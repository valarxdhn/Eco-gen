-- The public application reads through server routes. Remove direct anonymous table access.
REVOKE ALL PRIVILEGES ON TABLE
  public.alerts, public.audit_logs, public.community_reports, public.devices,
  public.gov_water_records, public.iot_sensor_readings, public.lab_records,
  public.locations, public.osm_water_infrastructure, public.profiles,
  public.sensor_readings, public.sync_logs, public.threshold_settings,
  public.water_quality_parameters, public.water_quality_samples,
  public.wqmis_failed_imports, public.wqmis_normalized_records,
  public.wqmis_raw_records, public.wqmis_sync_history
FROM anon;
