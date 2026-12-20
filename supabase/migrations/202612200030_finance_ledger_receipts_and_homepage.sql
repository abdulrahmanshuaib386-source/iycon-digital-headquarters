-- IYCON Finance Phase 1: expenditure ledger, official receipts and public aggregate summary.
-- Additive migration. Preserves existing payment submissions and campaign records.
BEGIN;

CREATE SEQUENCE IF NOT EXISTS public.iycon_finance_receipt_seq;

CREATE TABLE IF NOT EXISTS public.iycon_finance_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_reference text NOT NULL UNIQUE DEFAULT ('IYCON-EXP-' || to_char(now(),'YYYY') || '-' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))),
  title text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'General',
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'NGN',
  expense_date date NOT NULL DEFAULT current_date,
  payee text,
  payment_reference text,
  evidence_path text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','void')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS iycon_finance_expenses_status_date_idx
  ON public.iycon_finance_expenses(status,expense_date DESC);

CREATE TABLE IF NOT EXISTS public.iycon_finance_official_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_submission_id uuid NOT NULL UNIQUE REFERENCES public.iycon_payment_submissions(id) ON DELETE RESTRICT,
  receipt_number text NOT NULL UNIQUE,
  member_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
  member_name text NOT NULL,
  membership_number text,
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'NGN',
  payment_purpose text NOT NULL,
  payment_method text NOT NULL DEFAULT 'Bank transfer',
  transaction_reference text NOT NULL,
  payment_date date NOT NULL,
  verified_at timestamptz NOT NULL,
  verified_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','void')),
  void_reason text,
  voided_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  voided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS iycon_finance_receipts_member_idx
  ON public.iycon_finance_official_receipts(member_id,created_at DESC);

ALTER TABLE public.iycon_finance_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_finance_official_receipts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.iycon_finance_expenses TO authenticated;
GRANT SELECT ON public.iycon_finance_official_receipts TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.iycon_finance_receipt_seq TO authenticated;

DROP POLICY IF EXISTS iycon_finance_expenses_read ON public.iycon_finance_expenses;
CREATE POLICY iycon_finance_expenses_read ON public.iycon_finance_expenses
FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.has_platform_role('treasurer')
  OR public.has_platform_role('financial_secretary')
  OR public.has_platform_role('auditor')
);

DROP POLICY IF EXISTS iycon_finance_expenses_manage ON public.iycon_finance_expenses;
CREATE POLICY iycon_finance_expenses_manage ON public.iycon_finance_expenses
FOR INSERT TO authenticated
WITH CHECK (
  (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'))
  AND created_by = auth.uid() AND status = 'draft'
);

DROP POLICY IF EXISTS iycon_finance_expenses_update ON public.iycon_finance_expenses;
CREATE POLICY iycon_finance_expenses_update ON public.iycon_finance_expenses
FOR UPDATE TO authenticated
USING (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'))
WITH CHECK (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'));

DROP POLICY IF EXISTS iycon_finance_receipts_read ON public.iycon_finance_official_receipts;
CREATE POLICY iycon_finance_receipts_read ON public.iycon_finance_official_receipts
FOR SELECT TO authenticated
USING (
  member_id = auth.uid()
  OR public.has_platform_role('super_admin')
  OR public.has_platform_role('treasurer')
  OR public.has_platform_role('financial_secretary')
  OR public.has_platform_role('auditor')
);

-- Financial Secretary may maintain bank details; Auditor and Super Admin remain read-only here.
DROP POLICY IF EXISTS iycon_bank_accounts_manage ON public.iycon_bank_accounts;
CREATE POLICY iycon_bank_accounts_manage ON public.iycon_bank_accounts
FOR ALL TO authenticated
USING (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'))
WITH CHECK (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'));

-- The official receipt is generated only by the database after a payment is verified as paid.
CREATE OR REPLACE FUNCTION public.iycon_issue_official_finance_receipt()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member_name text;
  v_membership_number text;
  v_receipt_number text;
BEGIN
  IF NEW.status = 'paid' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'paid') THEN
    SELECT COALESCE(p.full_name, 'IYCON Member')
      INTO v_member_name
      FROM public.profiles p WHERE p.id = NEW.user_id;
    SELECT c.membership_number
      INTO v_membership_number
      FROM public.iycon_membership_cards c WHERE c.user_id = NEW.user_id;

    v_receipt_number := 'IYCON-RCP-' || to_char(COALESCE(NEW.verified_at,now()),'YYYY') || '-' ||
      lpad(nextval('public.iycon_finance_receipt_seq')::text,6,'0');

    INSERT INTO public.iycon_finance_official_receipts(
      payment_submission_id,receipt_number,member_id,member_name,membership_number,
      amount,currency,payment_purpose,payment_method,transaction_reference,
      payment_date,verified_at,verified_by
    ) VALUES (
      NEW.id,v_receipt_number,NEW.user_id,COALESCE(v_member_name,'IYCON Member'),
      v_membership_number,NEW.amount,NEW.currency,NEW.payment_purpose,
      CASE WHEN NEW.payment_source='manual_entry' THEN 'Recorded by Finance Office' ELSE 'Bank transfer' END,
      NEW.transaction_reference,NEW.payment_date,COALESCE(NEW.verified_at,now()),NEW.verified_by
    )
    ON CONFLICT (payment_submission_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS iycon_issue_official_receipt_trigger ON public.iycon_payment_submissions;
CREATE TRIGGER iycon_issue_official_receipt_trigger
AFTER INSERT OR UPDATE OF status ON public.iycon_payment_submissions
FOR EACH ROW EXECUTE FUNCTION public.iycon_issue_official_finance_receipt();

-- Backfill official receipts for payments that were already verified before this migration.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT * FROM public.iycon_payment_submissions
    WHERE status='paid'
      AND NOT EXISTS (
        SELECT 1 FROM public.iycon_finance_official_receipts x
        WHERE x.payment_submission_id=iycon_payment_submissions.id
      )
    ORDER BY verified_at NULLS LAST, submitted_at
  LOOP
    PERFORM set_config('iycon.finance_receipt_backfill','true',true);
    UPDATE public.iycon_payment_submissions
      SET status='paid'
      WHERE id=r.id;
  END LOOP;
END $$;

-- Approved expenses are the only expenditure deducted from the community balance.
CREATE OR REPLACE FUNCTION public.iycon_approve_finance_expense(p_expense_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF NOT (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary')) THEN
    RAISE EXCEPTION 'Only the Treasurer or Financial Secretary can approve expenditure';
  END IF;
  UPDATE public.iycon_finance_expenses
  SET status='approved', approved_by=auth.uid(), approved_at=now(), updated_at=now()
  WHERE id=p_expense_id AND status='draft';
  IF NOT FOUND THEN RAISE EXCEPTION 'Expense not found or is not awaiting approval'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.iycon_approve_finance_expense(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_approve_finance_expense(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.iycon_void_official_finance_receipt(p_receipt_id uuid,p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF NOT (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary')) THEN
    RAISE EXCEPTION 'Only authorised finance officers can void an official receipt';
  END IF;
  IF length(trim(COALESCE(p_reason,''))) < 5 THEN
    RAISE EXCEPTION 'A clear reason is required to void a receipt';
  END IF;
  UPDATE public.iycon_finance_official_receipts
  SET status='void',void_reason=trim(p_reason),voided_by=auth.uid(),voided_at=now()
  WHERE id=p_receipt_id AND status='issued';
  IF NOT FOUND THEN RAISE EXCEPTION 'Receipt not found or already void'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.iycon_void_official_finance_receipt(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_void_official_finance_receipt(uuid,text) TO authenticated;

-- Aggregate-only view: members can see community totals, never other members' payment rows.
CREATE OR REPLACE VIEW public.iycon_public_finance_summary AS
SELECT
  COALESCE((SELECT SUM(amount) FROM public.iycon_payment_submissions WHERE status='paid'),0)::numeric(14,2) AS total_verified_contributions,
  COALESCE((SELECT SUM(amount) FROM public.iycon_finance_expenses WHERE status='approved'),0)::numeric(14,2) AS total_expenditure,
  (
    COALESCE((SELECT SUM(amount) FROM public.iycon_payment_submissions WHERE status='paid'),0)
    - COALESCE((SELECT SUM(amount) FROM public.iycon_finance_expenses WHERE status='approved'),0)
  )::numeric(14,2) AS available_balance,
  COALESCE((SELECT SUM(amount) FROM public.iycon_payment_submissions WHERE status IN ('pending','clarification_required')),0)::numeric(14,2) AS pending_contributions,
  (SELECT COUNT(*) FROM public.iycon_payment_submissions WHERE status IN ('pending','clarification_required'))::bigint AS pending_submission_count;

GRANT SELECT ON public.iycon_public_finance_summary TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
