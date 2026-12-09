-- Run against an isolated database initialized with supabase/bootstrap.psql.
-- All fixture rows are rolled back.
begin;

insert into public.gov_water_records
  (source_agency, station_name, district, state, sample_date, turbidity_ntu, source_portal, imported_by)
select 'Scope test', 'Delhi fixture ' || n, 'Kolar', 'Delhi',
       '2026-05-16T18:00:00Z', 2, 'cpcb', 'scope-test'
from generate_series(1, 5) as n;

insert into public.gov_water_records
  (source_agency, station_name, district, state, sample_date, turbidity_ntu, source_portal, imported_by)
values
  ('Scope test', 'Karnataka fixture', 'Kolar', 'Karnataka', '2026-05-16T18:00:00Z', 0, 'cpcb', 'scope-test'),
  ('Scope test', 'Unknown district fixture', '', 'Karnataka', '2026-05-16T18:00:00Z', 1, 'cpcb', 'scope-test'),
  ('Scope test', 'Bengaluru South fixture', 'Bengaluru South', 'Karnataka', '2026-05-16T18:00:00Z', 1, 'cpcb', 'scope-test'),
  ('Scope test', 'Bangalore South fixture', 'Bangalore South', 'Karnataka', '2026-05-16T18:00:00Z', 1, 'cpcb', 'scope-test');

set local role anon;
do $test$
begin
  if (select count(*) from public.published_gov_water_records where source_agency = 'Scope test') <> 3 then
    raise exception 'Anonymous published results included out-of-scope or ambiguous geography';
  end if;
  if (select count(*) from public.published_gov_water_records
      where source_agency = 'Scope test' and district in ('Bengaluru South', 'Bangalore South')) <> 2
     or exists (select 1 from public.published_gov_water_records where source_agency = 'Scope test' and state = 'Delhi') then
    raise exception 'Anonymous published results failed district alias or state validation';
  end if;
  if has_table_privilege(current_user, 'public.staff_measurements', 'select') then
    raise exception 'Anonymous role can read staff measurements';
  end if;
end
$test$;

reset role;
set local role authenticated;
do $test$
begin
  if (select count(*) from public.published_gov_water_records where source_agency = 'Scope test') <> 3 then
    raise exception 'Authenticated published results included out-of-scope or ambiguous geography';
  end if;
  if (select count(*) from public.published_gov_water_records
      where source_agency = 'Scope test' and district in ('Bengaluru South', 'Bangalore South')) <> 2
     or exists (select 1 from public.published_gov_water_records where source_agency = 'Scope test' and state = 'Delhi') then
    raise exception 'Authenticated published results failed district alias or state validation';
  end if;
  if has_table_privilege(current_user, 'public.staff_measurements', 'select') then
    raise exception 'Authenticated role can directly read staff measurements';
  end if;
end
$test$;

reset role;
set local role service_role;
do $test$
begin
  if (select count(*) from public.staff_measurements where source_agency = 'Scope test') <> 9 then
    raise exception 'Service role could not read all staff measurement fixtures';
  end if;
end
$test$;

rollback;
