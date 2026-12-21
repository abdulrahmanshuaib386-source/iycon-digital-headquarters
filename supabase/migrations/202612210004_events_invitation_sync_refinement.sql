-- IYCON EVENTS / INVITATION SYNCHRONISATION REFINEMENT
-- Keep published invitation edits in sync with the linked Events Centre record.
-- Invitations do not currently collect an event end time, so ends_at remains NULL.

BEGIN;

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
  IF NEW.status IS DISTINCT FROM 'published' THEN
    UPDATE public.iycon_events
       SET status = 'cancelled',
           updated_at = now()
     WHERE source_invitation_id = NEW.id
       AND status <> 'cancelled';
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
    v_starts_at, NULL, NEW.venue, NEW.location, NEW.created_by, NEW.id
  )
  ON CONFLICT (source_invitation_id)
  WHERE source_invitation_id IS NOT NULL
  DO UPDATE SET
    title = EXCLUDED.title,
    description = EXCLUDED.description,
    event_type = EXCLUDED.event_type,
    status = 'published',
    starts_at = EXCLUDED.starts_at,
    ends_at = NULL,
    venue = EXCLUDED.venue,
    location = EXCLUDED.location,
    created_by = EXCLUDED.created_by,
    updated_at = now();

  RETURN NEW;
END;
$$;

-- Correct previously linked invitation events that were given a false end time.
UPDATE public.iycon_events
   SET ends_at = NULL,
       updated_at = now()
 WHERE source_invitation_id IS NOT NULL;

-- Re-run the backfill safely; the unique source index prevents duplicates.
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
  NULL,
  i.venue, i.location, i.created_by, i.id
FROM public.iycon_event_invitations i
WHERE i.status = 'published'
ON CONFLICT (source_invitation_id)
WHERE source_invitation_id IS NOT NULL
DO UPDATE SET
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  event_type = EXCLUDED.event_type,
  status = 'published',
  starts_at = EXCLUDED.starts_at,
  ends_at = NULL,
  venue = EXCLUDED.venue,
  location = EXCLUDED.location,
  created_by = EXCLUDED.created_by,
  updated_at = now();

NOTIFY pgrst, 'reload schema';
COMMIT;
