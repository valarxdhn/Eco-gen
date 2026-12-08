create table private.ecogene_rate_buckets (key_hash text primary key, hits integer not null,expires_at timestamptz not null);
create index ecogene_rate_expiry on private.ecogene_rate_buckets(expires_at);
alter table private.ecogene_rate_buckets enable row level security;
revoke all on private.ecogene_rate_buckets from public,anon,authenticated;
grant usage on schema private to service_role;
grant select,insert,update,delete on private.ecogene_rate_buckets to service_role;
create function public.ecogene_request_limit(key_hash text, maximum integer, seconds integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare hits_now integer; expiry timestamptz; at_time timestamptz := clock_timestamp();
begin
 if length(key_hash) <> 64 or maximum not between 1 and 10000 or seconds not between 1 and 3600 then raise exception 'Invalid rate window'; end if;
 delete from private.ecogene_rate_buckets b where b.expires_at<=at_time and b.key_hash<>ecogene_request_limit.key_hash;
 insert into private.ecogene_rate_buckets as b values(key_hash,1,at_time+make_interval(secs=>seconds))
 on conflict on constraint ecogene_rate_buckets_pkey do update set
 hits=case when b.expires_at<=at_time then 1 else least(b.hits+1,maximum+1) end,
 expires_at=case when b.expires_at<=at_time then excluded.expires_at else b.expires_at end
 returning hits,expires_at into hits_now,expiry;
 return jsonb_build_object('allowed',hits_now<=maximum,'remaining',greatest(0,maximum-hits_now),'retryAfterSec',greatest(1,ceil(extract(epoch from expiry-at_time))));
end;
$$;
revoke all on function public.ecogene_request_limit(text,integer,integer) from public,anon,authenticated;
grant execute on function public.ecogene_request_limit(text,integer,integer) to service_role;
notify pgrst,'reload schema';
