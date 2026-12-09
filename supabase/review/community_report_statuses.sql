-- Review and apply separately before enabling the two new moderation actions.
begin;
alter table public.community_reports drop constraint community_reports_status_check;
alter table public.community_reports add constraint community_reports_status_check
  check (status in ('submitted','under_review','verified','resolved','rejected'));
commit;
