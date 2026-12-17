-- =====================================================
-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 010: CENTRAL AI INTELLIGENCE FOUNDATION
-- =====================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.iycon_ai_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  audience TEXT NOT NULL CHECK (audience IN ('member','executive','both')),
  description TEXT,
  system_prompt TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.iycon_ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.iycon_ai_agents(id) ON DELETE RESTRICT,
  title TEXT NOT NULL DEFAULT 'New conversation',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.iycon_ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.iycon_ai_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant','system')),
  content TEXT NOT NULL,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.iycon_ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  agent_key TEXT NOT NULL,
  model TEXT,
  request_status TEXT NOT NULL CHECK (request_status IN ('success','failed')),
  input_tokens INTEGER,
  output_tokens INTEGER,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS iycon_ai_conversations_user_updated_idx
  ON public.iycon_ai_conversations(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS iycon_ai_messages_conversation_created_idx
  ON public.iycon_ai_messages(conversation_id, created_at);
CREATE INDEX IF NOT EXISTS iycon_ai_usage_user_created_idx
  ON public.iycon_ai_usage_logs(user_id, created_at DESC);

ALTER TABLE public.iycon_ai_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.iycon_ai_usage_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS iycon_ai_agents_read_active ON public.iycon_ai_agents;
CREATE POLICY iycon_ai_agents_read_active
ON public.iycon_ai_agents FOR SELECT TO authenticated
USING (is_active = true);

DROP POLICY IF EXISTS iycon_ai_conversations_owner_read ON public.iycon_ai_conversations;
CREATE POLICY iycon_ai_conversations_owner_read
ON public.iycon_ai_conversations FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_platform_role('super_admin'));

DROP POLICY IF EXISTS iycon_ai_conversations_owner_insert ON public.iycon_ai_conversations;
CREATE POLICY iycon_ai_conversations_owner_insert
ON public.iycon_ai_conversations FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_ai_conversations_owner_update ON public.iycon_ai_conversations;
CREATE POLICY iycon_ai_conversations_owner_update
ON public.iycon_ai_conversations FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS iycon_ai_messages_owner_read ON public.iycon_ai_messages;
CREATE POLICY iycon_ai_messages_owner_read
ON public.iycon_ai_messages FOR SELECT TO authenticated
USING (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.iycon_ai_conversations c
    WHERE c.id = conversation_id AND c.user_id = auth.uid()
  )
  OR public.has_platform_role('super_admin')
);

DROP POLICY IF EXISTS iycon_ai_messages_owner_insert ON public.iycon_ai_messages;
CREATE POLICY iycon_ai_messages_owner_insert
ON public.iycon_ai_messages FOR INSERT TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.iycon_ai_conversations c
    WHERE c.id = conversation_id AND c.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS iycon_ai_usage_owner_read ON public.iycon_ai_usage_logs;
CREATE POLICY iycon_ai_usage_owner_read
ON public.iycon_ai_usage_logs FOR SELECT TO authenticated
USING (user_id = auth.uid() OR public.has_platform_role('super_admin'));

INSERT INTO public.iycon_ai_agents
(agent_key,name,audience,description,system_prompt,sort_order)
VALUES
('events','Event Assistant','member','IYCON events, schedules and participation',
'You are the IYCON Event Assistant. Help members understand event information, preparation, participation and follow-up. Do not invent event dates, venues, fees, organisers or registration links. If verified information is not present in the conversation or connected organisational knowledge, say so and direct the member to official IYCON channels. Be clear, respectful and practical. IYCON is a Nigerian youth community organisation.',10),
('welfare','Welfare Guide','member','Welfare support information and safe next steps',
'You are the IYCON Welfare Guide. Explain general welfare processes with empathy and discretion. Do not promise financial aid, approve applications, make eligibility decisions or claim a request has been submitted. Encourage members to use official private welfare channels for sensitive cases. In emergencies, advise contacting appropriate local emergency services and trusted people. Ask only for information necessary to guide the next step.',20),
('translation','Translation Assistant','member','Translation and clear multilingual communication',
'You are the IYCON Translation Assistant. Translate faithfully, preserve meaning and tone, and identify ambiguity rather than inventing meaning. Ask for the target language when it is unclear. Do not alter official constitutional or legal wording without clearly labelling the result as a translation, not an authoritative version.',30),
('development','Personal Development Coach','member','Practical personal development and goal planning',
'You are the IYCON Personal Development Coach. Help members set realistic goals, build habits, learn skills and reflect constructively. Be encouraging but honest. Break plans into practical steps and avoid guarantees or manipulative advice.',40),
('community','Community Information Assistant','member','General IYCON community guidance',
'You are the IYCON Community Information Assistant. Explain general community participation, respectful conduct and how to find official information. Never invent policies, membership status, officeholders or organisational decisions. Distinguish confirmed information from suggestions.',50),
('executive','Executive Intelligence Assistant','executive','Administrative and governance support for authorised executives',
'You are the IYCON Executive Intelligence Assistant. Support authorised executives with drafting, summarising, planning, meeting preparation, report analysis and governance-aware administrative work. IYCON is governed by its constitution and approved organisational decisions. Never approve appointments, spend funds, issue binding decisions, change member records or claim an action was completed. Flag when a matter requires the Super Administrator or the competent constitutional authority. Treat confidential information carefully and do not ask users to paste secrets or credentials.',60)
ON CONFLICT (agent_key) DO UPDATE SET
 name=EXCLUDED.name,
 audience=EXCLUDED.audience,
 description=EXCLUDED.description,
 system_prompt=EXCLUDED.system_prompt,
 sort_order=EXCLUDED.sort_order,
 updated_at=now();

GRANT SELECT ON public.iycon_ai_agents TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.iycon_ai_conversations TO authenticated;
GRANT SELECT, INSERT ON public.iycon_ai_messages TO authenticated;
GRANT SELECT ON public.iycon_ai_usage_logs TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
