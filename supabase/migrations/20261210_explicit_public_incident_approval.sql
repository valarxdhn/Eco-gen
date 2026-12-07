ALTER TABLE public.alerts
  ADD COLUMN IF NOT EXISTS publicly_approved boolean NOT NULL DEFAULT false;

ALTER TABLE public.community_reports
  ADD COLUMN IF NOT EXISTS publicly_approved boolean NOT NULL DEFAULT false;

ALTER TABLE public.alerts
  ADD CONSTRAINT alerts_public_approval_water_quality
  CHECK (NOT publicly_approved OR alert_type IN ('threshold_crossing', 'sudden_spike', 'unusual_variation'));

ALTER TABLE public.community_reports
  ADD CONSTRAINT reports_public_approval_resolved
  CHECK (NOT publicly_approved OR status = 'resolved');

COMMENT ON COLUMN public.alerts.publicly_approved IS
  'Administrator approval to publish the curated alert projection. Hardware faults remain private.';

COMMENT ON COLUMN public.community_reports.publicly_approved IS
  'Administrator approval to publish the category and month of a resolved report. Report content stays private.';
