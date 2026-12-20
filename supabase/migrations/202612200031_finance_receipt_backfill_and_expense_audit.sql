-- IYCON Finance Phase 1A: backfill official receipts and protect approved expenditure.
BEGIN;

-- Correctly issue official receipts for payments verified before the receipt trigger existed.
INSERT INTO public.iycon_finance_official_receipts(
  payment_submission_id,receipt_number,member_id,member_name,membership_number,
  amount,currency,payment_purpose,payment_method,transaction_reference,
  payment_date,verified_at,verified_by
)
SELECT
  p.id,
  'IYCON-RCP-' || to_char(COALESCE(p.verified_at,p.submitted_at),'YYYY') || '-' ||
    lpad(nextval('public.iycon_finance_receipt_seq')::text,6,'0'),
  p.user_id,
  COALESCE(pr.full_name,'IYCON Member'),
  mc.membership_number,
  p.amount,p.currency,p.payment_purpose,
  CASE WHEN p.payment_source='manual_entry' THEN 'Recorded by Finance Office' ELSE 'Bank transfer' END,
  p.transaction_reference,p.payment_date,COALESCE(p.verified_at,p.submitted_at),p.verified_by
FROM public.iycon_payment_submissions p
LEFT JOIN public.profiles pr ON pr.id=p.user_id
LEFT JOIN public.iycon_membership_cards mc ON mc.user_id=p.user_id
WHERE p.status='paid'
  AND NOT EXISTS (
    SELECT 1 FROM public.iycon_finance_official_receipts r
    WHERE r.payment_submission_id=p.id
  )
ORDER BY COALESCE(p.verified_at,p.submitted_at),p.submitted_at;

CREATE TABLE IF NOT EXISTS public.iycon_finance_expense_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_id uuid REFERENCES public.iycon_finance_expenses(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  action text NOT NULL,
  old_status text,
  new_status text,
  amount numeric(14,2),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.iycon_finance_expense_audit_log ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.iycon_finance_expense_audit_log TO authenticated;
DROP POLICY IF EXISTS iycon_finance_expense_audit_read ON public.iycon_finance_expense_audit_log;
CREATE POLICY iycon_finance_expense_audit_read ON public.iycon_finance_expense_audit_log
FOR SELECT TO authenticated
USING (
  public.has_platform_role('super_admin')
  OR public.has_platform_role('treasurer')
  OR public.has_platform_role('financial_secretary')
  OR public.has_platform_role('auditor')
);

CREATE OR REPLACE FUNCTION public.iycon_guard_finance_expense_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF TG_OP='UPDATE' THEN
    IF OLD.status <> 'draft' THEN
      RAISE EXCEPTION 'Approved or void expenditure records are locked; create an audited correction instead';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       AND current_setting('iycon.finance_expense_approval',true) IS DISTINCT FROM 'true' THEN
      RAISE EXCEPTION 'Use the authorised expenditure approval workflow';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS iycon_guard_finance_expense_trigger ON public.iycon_finance_expenses;
CREATE TRIGGER iycon_guard_finance_expense_trigger
BEFORE UPDATE ON public.iycon_finance_expenses
FOR EACH ROW EXECUTE FUNCTION public.iycon_guard_finance_expense_changes();

CREATE OR REPLACE FUNCTION public.iycon_audit_finance_expense_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  INSERT INTO public.iycon_finance_expense_audit_log(
    expense_id,actor_id,action,old_status,new_status,amount,details
  ) VALUES (
    NEW.id,auth.uid(),
    CASE WHEN TG_OP='INSERT' THEN 'expense_created'
         WHEN OLD.status IS DISTINCT FROM NEW.status THEN 'expense_status_changed'
         ELSE 'expense_details_updated' END,
    CASE WHEN TG_OP='INSERT' THEN NULL ELSE OLD.status END,
    NEW.status,NEW.amount,
    jsonb_build_object('reference',NEW.expense_reference,'title',NEW.title,'category',NEW.category,
      'payee',NEW.payee,'approved_by',NEW.approved_by,'approved_at',NEW.approved_at)
  );
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS iycon_audit_finance_expense_trigger ON public.iycon_finance_expenses;
CREATE TRIGGER iycon_audit_finance_expense_trigger
AFTER INSERT OR UPDATE ON public.iycon_finance_expenses
FOR EACH ROW EXECUTE FUNCTION public.iycon_audit_finance_expense_change();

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
  PERFORM set_config('iycon.finance_expense_approval','true',true);
  UPDATE public.iycon_finance_expenses
  SET status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now()
  WHERE id=p_expense_id AND status='draft';
  IF NOT FOUND THEN RAISE EXCEPTION 'Expense not found or is not awaiting approval'; END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.iycon_approve_finance_expense(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iycon_approve_finance_expense(uuid) TO authenticated;

-- Financial Secretary and Treasurer are the only officers who verify or manually record payments.
DROP POLICY IF EXISTS iycon_payments_review ON public.iycon_payment_submissions;
CREATE POLICY iycon_payments_review ON public.iycon_payment_submissions
FOR UPDATE TO authenticated
USING (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'))
WITH CHECK (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'));

DROP POLICY IF EXISTS iycon_payments_manual_entry ON public.iycon_payment_submissions;
CREATE POLICY iycon_payments_manual_entry ON public.iycon_payment_submissions
FOR INSERT TO authenticated
WITH CHECK (
  (public.has_platform_role('treasurer') OR public.has_platform_role('financial_secretary'))
  AND payment_source='manual_entry'
  AND status='paid'
  AND verified_by=auth.uid()
  AND verified_at IS NOT NULL
);

-- If a verified payment is formally reversed, void its official receipt as well.
CREATE OR REPLACE FUNCTION public.iycon_void_receipt_when_payment_reversed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF OLD.status='paid' AND NEW.status IS DISTINCT FROM 'paid' THEN
    UPDATE public.iycon_finance_official_receipts
    SET status='void',
        void_reason='Underlying payment verification was reversed: ' || COALESCE(NEW.treasurer_note,'No reason supplied'),
        voided_by=auth.uid(),
        voided_at=now()
    WHERE payment_submission_id=NEW.id AND status='issued';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS iycon_void_receipt_on_payment_reversal ON public.iycon_payment_submissions;
CREATE TRIGGER iycon_void_receipt_on_payment_reversal
AFTER UPDATE OF status ON public.iycon_payment_submissions
FOR EACH ROW EXECUTE FUNCTION public.iycon_void_receipt_when_payment_reversed();

-- Lock the financial facts of a verified payment. Reversal requires a recorded reason and is audited.
CREATE OR REPLACE FUNCTION public.iycon_guard_verified_payment_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path=public
AS $$
BEGIN
  IF OLD.status='paid' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.amount IS DISTINCT FROM OLD.amount
       OR NEW.currency IS DISTINCT FROM OLD.currency
       OR NEW.payment_purpose IS DISTINCT FROM OLD.payment_purpose
       OR NEW.payment_date IS DISTINCT FROM OLD.payment_date
       OR NEW.transaction_reference IS DISTINCT FROM OLD.transaction_reference
       OR NEW.bank_account_id IS DISTINCT FROM OLD.bank_account_id
       OR NEW.payment_source IS DISTINCT FROM OLD.payment_source
       OR NEW.receipt_path IS DISTINCT FROM OLD.receipt_path THEN
      RAISE EXCEPTION 'Verified payment details are locked. Reverse the verification with a reason before recording a correction.';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status
       AND length(trim(COALESCE(NEW.treasurer_note,''))) < 5 THEN
      RAISE EXCEPTION 'A clear audit reason is required to reverse a verified payment.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS iycon_guard_verified_payment_trigger ON public.iycon_payment_submissions;
CREATE TRIGGER iycon_guard_verified_payment_trigger
BEFORE UPDATE ON public.iycon_payment_submissions
FOR EACH ROW EXECUTE FUNCTION public.iycon_guard_verified_payment_changes();

NOTIFY pgrst,'reload schema';
COMMIT;
