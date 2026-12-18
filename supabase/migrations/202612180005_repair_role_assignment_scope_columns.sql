-- IYCON repair: restore scope columns required by appointment and role-assignment RPCs.
-- Existing assignments are treated as global unless explicitly scoped later.
BEGIN;

ALTER TABLE public.user_role_assignments
  ADD COLUMN IF NOT EXISTS scope_type text NOT NULL DEFAULT 'global';

ALTER TABLE public.user_role_assignments
  ADD COLUMN IF NOT EXISTS scope_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.user_role_assignments'::regclass
      AND conname = 'user_role_assignments_scope_consistency_check'
  ) THEN
    ALTER TABLE public.user_role_assignments
      ADD CONSTRAINT user_role_assignments_scope_consistency_check
      CHECK (
        (scope_type = 'global' AND scope_id IS NULL)
        OR
        (scope_type IN ('office','department','chat_room') AND scope_id IS NOT NULL)
      );
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS user_role_assignments_active_scope_idx
  ON public.user_role_assignments(user_id, role_id, scope_type, scope_id)
  WHERE revoked_at IS NULL;

NOTIFY pgrst, 'reload schema';
COMMIT;
