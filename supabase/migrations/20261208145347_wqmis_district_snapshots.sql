create table if not exists public.wqmis_district_snapshots (
  state text not null,
  financial_year text not null check (financial_year ~ '^[0-9]{4}-[0-9]{4}$'),
  captured_on date not null,
  report_type text not null check (report_type in ('WQ1', 'WQ2', 'WQ5')),
  district_id text not null check (district_id ~ '^[0-9]+$'),
  district text not null,
  metrics jsonb not null check (jsonb_typeof(metrics) = 'object'),
  source_url text not null check (source_url like 'https://ejalshakti.gov.in/WQMIS/Report/%'),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  primary key (state, financial_year, captured_on, report_type, district_id)
);

alter table public.wqmis_district_snapshots enable row level security;

revoke all on public.wqmis_district_snapshots from public, anon, authenticated;
grant select on public.wqmis_district_snapshots to anon, authenticated;
grant select, insert, update on public.wqmis_district_snapshots to service_role;

drop policy if exists "Read published WQMIS district reports" on public.wqmis_district_snapshots;
create policy "Read published WQMIS district reports" on public.wqmis_district_snapshots
  for select to anon, authenticated using (true);
