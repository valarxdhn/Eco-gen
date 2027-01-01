import {Label} from "@/context/LanguageContext";
import { Building2, ClipboardCheck, FlaskConical } from "lucide-react";
import { displayCount, panel, ReleaseHeader, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { laboratoryCapture, laboratoryDirectory, laboratoryTesting } from "@/lib/wqmisPublished";

export const metadata = { title: "Laboratories · EcoGene" };

import {LabFinder} from "@/components/LabFinder";
import directory from "../../../data/official/wqmis-karnataka-lab-facilities.json";
import {canonicalDistrict} from "@/lib/karnatakaScope";

export default async function Laboratories({searchParams}) {
  const district=canonicalDistrict((await searchParams).district)||"";
  const groups=Object.values(directory).map(row=>({...row,district:canonicalDistrict(row.district)})).filter(row=>row.district);
  return <>
    <LabFinder asOf={new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Kolkata"})} initial={district} groups={groups}/>
    <details><summary className="cursor-pointer py-4"><Label>Statewide figures and laboratory results</Label></summary>
    <ReleaseHeader title="Laboratories" icon={FlaskConical}
      action={{ href: "/water-quality?source=laboratory"+(district?"&district="+encodeURIComponent(district):""), label: "Browse individual laboratory results" }}>
      <p>Laboratory directories and testing activity reported for Karnataka by WQMIS.</p>
    </ReleaseHeader>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><Building2 size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title">Laboratory directory</h2>
        </div>
        {laboratoryDirectory ? <>
          <dl className="mt-4 grid grid-cols-2 gap-2">
            <div className="eco-figure"><dt className="text-sm">Laboratories listed</dt><dd className="eco-metric-number">{displayCount(laboratoryDirectory.totals.laboratories)}</dd></div>
            <div className="eco-figure"><dt className="text-sm">Accredited or recognised</dt><dd className="eco-metric-number">{displayCount(laboratoryDirectory.totals.accredited_laboratories)}</dd></div>
          </dl>
          <p className="mt-3 text-sm text-[#50665c]">Covers 31 district views. The directory has no financial-year selector.</p>
          <SourceNote captured={laboratoryCapture} link={laboratoryDirectory.source_url} label="WQMIS WQ3 directory" />
        </> : <p role="status">Directory snapshot unavailable.</p>}
      </section>
      <section className={panel}>
        <div className="flex items-center gap-3">
          <span className="eco-metric-icon"><ClipboardCheck size={18} aria-hidden="true" /></span>
          <h2 className="eco-card-title">Laboratory testing activity</h2>
        </div>
        {laboratoryTesting ? <>
          <dl className="eco-figure mt-4"><dt className="text-sm">Samples reported tested in FY {ACTIVE_WATER_SCOPE.financialYearLabel}</dt>
            <dd className="eco-metric-number">{displayCount(laboratoryTesting.totals.samples_tested)}</dd>
          </dl>
          <SourceNote captured={laboratoryCapture} link={laboratoryTesting.source_url} label="WQMIS L2 laboratory testing" />
        </> : <p role="status">Testing activity snapshot unavailable.</p>}
      </section>
    </div>
    </details>
  </>;
}
