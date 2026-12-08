create table if not exists public.wqmis_detail_snapshots (
  state text not null,
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{4}$'),
  captured_on date not null,
  report_type text not null check (report_type in ('WQ1', 'WQ2', 'WQ5')),
  test_mode text not null check (test_mode in ('all', 'ftk', 'lab')),
  geographic_level text not null check (geographic_level in ('district', 'block', 'gram_panchayat', 'village')),
  area_key text not null,
  district_id text not null check (district_id ~ '^[0-9]+$'),
  block_id text check (block_id ~ '^[0-9]+$'),
  gram_panchayat_id text check (gram_panchayat_id ~ '^[0-9]+$'),
  area_name text not null,
  metrics jsonb not null check (jsonb_typeof(metrics) = 'object'),
  source_url text not null check (source_url like 'https://%ejalshakti.gov.in/WQMIS/Report/%'),
  primary key (state, financial_year, captured_on, report_type, test_mode, geographic_level, area_key),
  check (geographic_level = 'district' or block_id is not null),
  check (geographic_level in ('district', 'block') or gram_panchayat_id is not null)
);

alter table public.wqmis_detail_snapshots enable row level security;
revoke all on public.wqmis_detail_snapshots from public, anon, authenticated;
grant select, insert, update on public.wqmis_detail_snapshots to service_role;
