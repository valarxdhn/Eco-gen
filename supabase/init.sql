-- EcoGene Watch — Initial Non-Fake Configuration Seed
-- Only initializes default threshold settings. No synthetic readings or fake records are inserted.

INSERT INTO public.threshold_settings (
  id,
  turbidity_warning_ntu,
  turbidity_critical_ntu,
  turbidity_spike_delta_ntu,
  tds_warning_ppm,
  tds_critical_ppm,
  tds_spike_delta_ppm,
  alert_cooldown_sec,
  default_heartbeat_timeout_sec,
  updated_by
) VALUES (
  1,
  5.0,
  15.0,
  4.0,
  500.0,
  1000.0,
  150.0,
  300,
  300,
  'system_init'
)
ON CONFLICT (id) DO NOTHING;
