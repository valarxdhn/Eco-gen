create function public.browse_wqmis(filters jsonb, page_number integer, page_size integer)
returns jsonb language sql stable security invoker set search_path='' as $$
with filtered as materialized (
 select r.*, concat_ws('|',state,district,coalesce(nullif(sample_id,''),source_record_id,id::text)) as sample_key,
   case when nullif(village,'') is not null then concat_ws('|',state,district,coalesce(nullif(village_code,''),village)) end as village_key,
   coalesce(nullif(district,''),'Unspecified') as area, coalesce(to_char(testing_date,'YYYY-MM'),'Undated') as month
 from public.published_wqmis_normalized_records r
 where (filters->>'state' is null or state ilike '%' || (filters->>'state') || '%')
 and (filters->>'district' is null or district ilike '%' || (filters->>'district') || '%')
 and (filters->>'block' is null or block ilike '%' || (filters->>'block') || '%')
 and (filters->>'gramPanchayat' is null or gram_panchayat ilike '%' || (filters->>'gramPanchayat') || '%')
 and (filters->>'village' is null or village ilike '%' || (filters->>'village') || '%')
 and (filters->>'reportType' is null or report_type=filters->>'reportType')
 and (filters->>'from' is null or testing_date >= (filters->>'from')::date)
 and (filters->>'to' is null or testing_date <= (filters->>'to')::date)
 and (filters->>'parameter' is null or ((filters->>'parameter') in ('ph','tds','turbidity','fluoride','nitrate','arsenic','iron','chloride','residual_chlorine') and to_jsonb(r)->>(filters->>'parameter') is not null))
), paged as (
 select to_jsonb(f)-array['sample_key','village_key','area','month'] as item
 from filtered f order by testing_date desc nulls last,id
 limit greatest(1,least(page_size,200)) offset ((greatest(1,page_number)::bigint-1)*greatest(1,least(page_size,200)))
), grouped as (
 select area,month,grouping(area) as is_month,count(distinct sample_key) as samples,
 count(distinct sample_key) filter(where report_type='WQ4' or sample_source_hint='laboratory') as lab,
 count(distinct sample_key) filter(where report_type='WQ5') as ftk,
 count(distinct sample_key) filter(where contamination_status='contaminated') as flagged
 from (select f.*,case when nullif(laboratory_name,'') is not null and report_type not in ('WQ5','WQ6') then 'laboratory' end as sample_source_hint from filtered f) x
 group by grouping sets ((area),(month))
), params as (
 select p.name,count(p.val) as measured,count(*) filter(where p.val > p.high or p.val < p.low) as exceedances
 from filtered f cross join lateral (values ('ph',ph,6.5,8.5),('tds',tds,null,2000),('turbidity',turbidity,null,5),('fluoride',fluoride,null,1.5),('nitrate',nitrate,null,45),('arsenic',arsenic,null,0.05),('iron',iron,null,1.0),('chloride',chloride,null,1000)) p(name,val,low,high)
 group by p.name
)
select jsonb_build_object('records',coalesce((select jsonb_agg(item) from paged),'[]'::jsonb),'page',greatest(1,page_number),'limit',greatest(1,least(page_size,200)),'total',count(*),'summary',jsonb_build_object(
 'totalVillages',count(distinct village_key),'totalSamples',count(distinct sample_key),
 'labSamples',count(distinct sample_key) filter(where report_type='WQ4' or (report_type not in ('WQ5','WQ6') and nullif(laboratory_name,'') is not null)),
 'ftkSamples',count(distinct sample_key) filter(where report_type='WQ5'),
 'contaminatedVillages',count(distinct village_key) filter(where contamination_status='contaminated'),
 'districtStats',coalesce((select jsonb_agg(jsonb_build_object('district',area,'samples',samples,'labSamples',lab,'ftkSamples',ftk,'contaminated',flagged) order by area) from grouped where is_month=0),'[]'::jsonb),
 'historicalTrends',coalesce((select jsonb_agg(jsonb_build_object('month',month,'labSamples',lab,'ftkSamples',ftk,'contaminated',flagged) order by month) from grouped where is_month=1),'[]'::jsonb),
 'parameterMeasurements',coalesce((select jsonb_object_agg(name,measured) from params),'{}'::jsonb),
 'parameterContamination',coalesce((select jsonb_object_agg(name,exceedances) from params),'{}'::jsonb)
)) from filtered;
$$;
revoke all on function public.browse_wqmis(jsonb,integer,integer) from public;
grant execute on function public.browse_wqmis(jsonb,integer,integer) to anon,authenticated;
notify pgrst, 'reload schema';
