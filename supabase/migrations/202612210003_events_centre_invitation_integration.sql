-- IYCON EVENTS CENTRE INTEGRATION
-- A published, approved invitation becomes one official Events Centre record.
-- Existing manually-created events and invitation records are preserved.

BEGIN;

ALTER TABLE public.iycon_events
  ADD COLUMN IF NOT EXISTS source_invitation_id uuid
  REFERENCES public.iycon_event_invitations(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS iycon_events_source_invitation_uidx
  ON public.iycon_events(source_invitation_id)
  WHERE source_invitation_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.iycon_sync_published_invitation_to_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_starts_at timestamptz;
  v_event_type text;
BEGIN
  IF NEW.status <> 'published' THEN
    RETURN NEW;
  END IF;

  -- Avoid rewriting an event every time an unrelated invitation field changes.
  -- Re-publishing after a status change will safely update the same linked event.
  IF TG_OP = 'UPDATE' AND OLD.status = 'published' THEN
    RETURN NEW;
  END IF;

  IF NEW.date IS NULL THEN
    v_starts_at := NULL;
  ELSE
    v_starts_at :=
      (NEW.date + COALESCE(NULLIF(NEW.time, '')::time, TIME '00:00'))
      AT TIME ZONE 'Africa/Lagos';
  END IF;

  v_event_type := CASE
    WHEN lower(COALESCE(NEW.category, '')) LIKE '%meeting%' THEN 'meeting'
    WHEN lower(COALESCE(NEW.category, '')) LIKE '%cultural%' THEN 'cultural'
    WHEN lower(COALESCE(NEW.category, '')) LIKE '%fundrais%' THEN 'fundraising'
    ELSE 'community'
  END;

  INSERT INTO public.iycon_events (
    title, description, event_type, status, starts_at, ends_at,
    venue, location, created_by, source_invitation_id
  )
  VALUES (
    NEW.title, NEW.description, v_event_type, 'published',
    v_starts_at, v_starts_at, NEW.venue, NEW.location,
    NEW.created_by, NEW.id
  )
  ON CONFLICT (source_invitation_id)
  WHERE source_invitation_id IS NOT NULL
  DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    event_type = EXCLUDED.event_type,
    status = 'published',
    starts_at = EXCLUDED.starts_at,
    ends_at = EXCLUDED.ends_at,
    venue = EXCLUDED.venue,
    location = EXCLUDED.location,
    created_by = EXCLUDED.created_by,
    updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS iycon_published_invitation_to_event
  ON public.iycon_event_invitations;

CREATE TRIGGER iycon_published_invitation_to_event
AFTER INSERT OR UPDATE ON public.iycon_event_invitations
FOR EACH ROW
EXECUTE FUNCTION public.iycon_sync_published_invitation_to_event();

-- Backfill invitations that were already published before this integration.
INSERT INTO public.iycon_events (
  title, description, event_type, status, starts_at, ends_at,
  venue, location, created_by, source_invitation_id
)
SELECT
  i.title,
  i.description,
  CASE
    WHEN lower(COALESCE(i.category, '')) LIKE '%meeting%' THEN 'meeting'
    WHEN lower(COALESCE(i.category, '')) LIKE '%cultural%' THEN 'cultural'
    WHEN lower(COALESCE(i.category, '')) LIKE '%fundrais%' THEN 'fundraising'
    ELSE 'community'
  END,
  'published',
  CASE WHEN i.date IS NULL THEN NULL
       ELSE (i.date + COALESCE(NULLIF(i.time, '')::time, TIME '00:00'))
            AT TIME ZONE 'Africa/Lagos'
  END,
  CASE WHEN i.date IS NULL THEN NULL
       ELSE (i.date + COALESCE(NULLIF(i.time, '')::time, TIME '00:00'))
            AT TIME ZONE 'Africa/Lagos'
  END,
  i.venue, i.location, i.created_by, i.id
FROM public.iycon_event_invitations i
WHERE i.status = 'published'
ON CONFLICT (source_invitation_id)
WHERE source_invitation_id IS NOT NULL
DO NOTHING;

CREATE INDEX IF NOT EXISTS iycon_events_source_invitation_idx
  ON public.iycon_events(source_invitation_id);

NOTIFY pgrst, 'reload schema';
COMMIT;
