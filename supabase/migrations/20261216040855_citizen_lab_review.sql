-- Review before applying. Only server routes may read private originals.
create table public.citizen_lab_reviews (
  id uuid primary key default gen_random_uuid(),
  district text not null,
  block text not null,
  village text not null,
  document_hash text unique not null,
  report_hash text unique not null,
  original text not null check (length(original) <= 4194304),
  mime text not null check (mime in ('application/pdf','image/png','image/jpeg')),
  lab text not null,
  report_number text not null,
  tested date not null,
  readings jsonb not null check (jsonb_typeof(readings) = 'array'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  reviewed_by text,
  reviewed_at timestamptz
);
alter table public.citizen_lab_reviews enable row level security;
revoke all on public.citizen_lab_reviews from public, anon, authenticated;
grant select, insert, update on public.citizen_lab_reviews to service_role;
create index citizen_lab_place on public.citizen_lab_reviews (district, block, village, tested desc) where status='approved';
create index citizen_lab_pending on public.citizen_lab_reviews (created_at) where status='pending';
