-- Preserve the original source labels while recognizing the renamed district.
-- This function must already exist from the Karnataka public-scope migration.
do $$
begin
  if to_regprocedure('public.is_karnataka_water_location(text,text)') is null then
    raise exception 'Apply and reconcile the Karnataka public-scope migration first';
  end if;
end
$$;

create or replace function public.is_karnataka_water_location(state_name text, district_name text)
returns boolean language sql immutable strict set search_path = '' as $$
  select lower(state_name) = 'karnataka' and lower(district_name) in (
    'bagalkote', 'bagalkot', 'ballari', 'bellary', 'belagavi', 'belgaum',
    'bengaluru rural', 'bangalore rural', 'bengaluru urban', 'bangalore urban',
    'bidar', 'chamarajanagara', 'chamarajanagar', 'chikkaballapura', 'chikkaballapur',
    'chikkamagaluru', 'chikmagalur', 'chitradurga', 'dakshina kannada', 'davangere',
    'davanagere', 'dharwad', 'gadag', 'hassan', 'haveri', 'kalaburagi', 'gulbarga',
    'kodagu', 'kolar', 'koppal', 'mandya', 'mysuru', 'mysore', 'raichur',
    'ramanagara', 'ramanagar', 'bengaluru south', 'bangalore south',
    'shivamogga', 'shimoga', 'tumakuru', 'tumkur', 'udupi', 'uttara kannada',
    'vijayanagar', 'vijayanagara', 'vijayapura', 'bijapur', 'yadgir'
  );
$$;
