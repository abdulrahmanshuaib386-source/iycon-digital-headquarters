-- IYCON DIGITAL HEADQUARTERS
-- MIGRATION 011: LIVEKIT VOICE & VIDEO MEETING SUPPORT
-- Run only after confirming Migration 001 created the meetings tables.

BEGIN;

-- The original meetings table already contains the meeting schedule,
-- host, access level, participants, attendance, agenda, minutes,
-- resolutions and action-item records. This migration adds LiveKit support.
ALTER TABLE public.meetings
  DROP CONSTRAINT IF EXISTS meetings_provider_check;

ALTER TABLE public.meetings
  ADD CONSTRAINT meetings_provider_check
  CHECK (provider IS NULL OR provider IN ('jitsi', 'livekit', 'other'));

ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS call_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS call_ended_at timestamptz;

CREATE INDEX IF NOT EXISTS meetings_live_status_idx
  ON public.meetings(status, starts_at)
  WHERE status IN ('scheduled', 'live');

COMMIT;
