grant create on schema public to ecogene_public_reader;
grant select(synced_at,report_type,state,mode,status,records_imported,records_fetched,duplicates_skipped) on public.wqmis_sync_history to ecogene_public_reader;
create policy ecogene_public_sync_status on public.wqmis_sync_history for select to ecogene_public_reader using (true);
create view public.published_wqmis_sync_status with (security_barrier=true) as
select synced_at,report_type,state,mode,status,records_imported,records_fetched,duplicates_skipped from public.wqmis_sync_history;
alter view public.published_wqmis_sync_status owner to ecogene_public_reader;
revoke all on public.published_wqmis_sync_status from public,anon,authenticated,service_role;
grant select on public.published_wqmis_sync_status to anon,authenticated;
revoke create on schema public from ecogene_public_reader;
notify pgrst,'reload schema';
