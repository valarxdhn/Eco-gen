import { displayCount, panel, ReleaseHeader, SectionLink, SourceNote } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import { laboratoryCapture, laboratoryDirectory, laboratoryTesting } from "@/lib/wqmisPublished";

export const metadata = { title: "Laboratories · EcoGene Watch" };

export default function Laboratories() {
  return <>
    <ReleaseHeader title="Laboratories"><p>Karnataka laboratory directory counts and testing activity reported by WQMIS.</p></ReleaseHeader>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel}>
        <h2 className="text-lg font-semibold">Laboratory directory</h2>
        {laboratoryDirectory ? <>
          <p className="mt-3">{displayCount(laboratoryDirectory.totals.laboratories)} laboratories listed across the 31 district views. The report lists {displayCount(laboratoryDirectory.totals.accredited_laboratories)} as accredited or recognised.</p>
          <p className="mt-2 text-sm">The directory has no financial-year selector.</p>
          <SourceNote captured={laboratoryCapture} link={laboratoryDirectory.source_url} label="WQMIS WQ3 directory" />
        </> : <p role="status">Directory snapshot unavailable.</p>}
      </section>
      <section className={panel}>
        <h2 className="text-lg font-semibold">Laboratory testing activity</h2>
        {laboratoryTesting ? <>
          <p className="mt-3">{displayCount(laboratoryTesting.totals.samples_tested)} samples reported tested in FY {ACTIVE_WATER_SCOPE.financialYearLabel}.</p>
          <SourceNote captured={laboratoryCapture} link={laboratoryTesting.source_url} label="WQMIS L2 laboratory testing" />
        </> : <p role="status">Testing activity snapshot unavailable.</p>}
      </section>
    </div>
    <p className="mt-6"><SectionLink href="/water-quality?source=laboratory">Browse individual laboratory results</SectionLink></p>
  </>;
}
