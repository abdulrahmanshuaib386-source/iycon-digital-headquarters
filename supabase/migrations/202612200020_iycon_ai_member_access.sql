-- IYCON Migration 020: Enable authenticated members to discover and use Member AI.
-- Executive AI remains restricted by the iycon-ai-hydrogen Edge Function.
BEGIN;

GRANT SELECT ON public.iycon_ai_agents TO authenticated;

DROP POLICY IF EXISTS iycon_ai_agents_active_member_read ON public.iycon_ai_agents;

CREATE POLICY iycon_ai_agents_active_member_read
ON public.iycon_ai_agents
FOR SELECT
TO authenticated
USING (
  is_active = true
  AND audience IN ('member', 'both')
);

NOTIFY pgrst, 'reload schema';

COMMIT;
