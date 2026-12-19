-- IYCON AI: allow each member to permanently remove only their own chat thread.
-- Rename/archive are already covered by the owner UPDATE policy in migration 010.
BEGIN;
DROP POLICY IF EXISTS iycon_ai_conversations_owner_delete ON public.iycon_ai_conversations;
CREATE POLICY iycon_ai_conversations_owner_delete
ON public.iycon_ai_conversations
FOR DELETE TO authenticated
USING (user_id = auth.uid());
GRANT DELETE ON public.iycon_ai_conversations TO authenticated;
CREATE INDEX IF NOT EXISTS iycon_ai_conversations_owner_agent_updated_idx
ON public.iycon_ai_conversations(user_id,agent_id,updated_at DESC);
NOTIFY pgrst,'reload schema';
COMMIT;
