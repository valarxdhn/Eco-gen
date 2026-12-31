import {Label} from "@/context/LanguageContext";
import { notFound } from "next/navigation";
import { Droplets, House, Layers, MapPin } from "lucide-react";
import { displayCount, panel, ReleaseHeader, SectionLink, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { captureDay, districtCoverage, districtFields, districtReports, wq4Parameters } from "@/lib/wqmisPublished";

const reportIcons = { WQ1: Droplets, WQ2: Layers, WQ5: House };

export function generateStaticParams() {
  return districtCoverage.map(({ id }) => ({ districtId: id }));
}

export default async function DistrictPage({ params }) {
  const { districtId } = await params;
  const district = districtCoverage.find(row => row.id === districtId);
  if (!district) notFound();
  return <>
    <p className="mb-5"><SectionLink href="/districts"><Label>All districts</Label></SectionLink></p>
    <ReleaseHeader title={district.name} icon={MapPin}
      action={{ href: `/water-quality?district=${encodeURIComponent(district.name)}`, label: <><Label>Find individual results in</Label> · {district.name}</> }}>
      <p><Label>Karnataka · Financial year</Label> {ACTIVE_WATER_SCOPE.financialYearLabel}</p>
    </ReleaseHeader>
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {Object.entries(districtFields).map(([code, section]) => {
        const Icon = reportIcons[code];
        return <section key={code} className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Icon aria-hidden="true" size={18} /></span>
          <h2 className="eco-card-title"><Label>{section.title}</Label></h2>
        </div>
        <dl className="mt-3 text-sm">
          {Object.entries(section.fields).map(([key, label]) => <div className="eco-value-row" key={key}>
            <dt><Label>{label}</Label></dt><dd>{displayCount(district[code][key])}</dd>
          </div>)}
        </dl>
        <SourceNote captured={captureDay} link={districtReports[code].source_url} label={`WQMIS ${code}`} />
      </section>;
      })}
    </div>
    <section className={`${panel} mt-6`}>
      <h2 className="text-lg font-semibold"><Label>WQ4 parameter-wise testing</Label></h2>
      {wq4Parameters ? <>
        <p className="mt-2 text-sm"><Label>Government-reported testing counts for each parameter. Counts describe report categories and are not individual measurements.</Label></p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead><tr><th scope="col" className="py-2"><Label>Parameter</Label></th><th scope="col" className="py-2 text-right"><Label>Sources</Label></th><th scope="col" className="py-2 text-right"><Label>Villages</Label></th></tr></thead>
            <tbody>{wq4Parameters.parameters.map(parameter => {
              const row = parameter.records.find(record => record.district_id === districtId);
              return <tr key={parameter.id} className="border-t border-emerald-950/10"><th scope="row" className="py-2 font-medium"><Label>{parameter.name}</Label></th><td className="py-2 text-right">{displayCount(row.metrics.sources)}</td><td className="py-2 text-right">{displayCount(row.metrics.villages)}</td></tr>;
            })}</tbody>
          </table>
        </div>
        <SourceNote captured={wq4Parameters.captured_on} link="https://ejalshakti.gov.in/WQMIS/Report/Report_p" label="WQMIS WQ4 report" />
      </> : <p role="status" className="mt-2"><Label>WQ4 district counts are unavailable.</Label></p>}
    </section>
  </>;
}
