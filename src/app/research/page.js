import { ResearchSections } from "@/components/ResearchSections";
import {PublicExport} from "@/components/PublicExport";
import {Label,LocalDay} from "@/context/LanguageContext";
import coverage from "../../../data/official/jjm-coverage-2026-12-31.json";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Beaker,
  CalendarDays,
  Database,
  Droplet,
  House,
} from "lucide-react";
import { DistrictCoverage } from "@/components/DistrictCoverage";
import { displayCount } from "@/components/ReleaseLayout";
import { ACTIVE_WATER_SCOPE } from "@/lib/karnatakaScope";
import {
  captureDay,
  districtReports,
  districtTable,
} from "@/lib/wqmisPublished";

const metrics = [
  {
    report: "WQ1",
    field: "achieved",
    label: "Source tests achieved",
    baseline: "planned",
    context: "tests planned",
    Icon: Droplet,
  },
  {
    report: "WQ2",
    field: "storage_tested",
    label: "Storage structures tested",
    baseline: "storage_structures",
    context: "structures listed",
    Icon: Database,
  },
  {
    report: "WQ5",
    field: "samples_tested",
    label: "Village test entries",
    context: "All reported test modes",
    Icon: House,
  },
];

export default function Overview() {
  return (
    <>
      <header className="eco-hero water-banner">
        <div className="eco-hero-copy">
          <p className="eco-hero-period">
            <CalendarDays aria-hidden="true" size={15} /> <Label>Financial year</Label>{" "}
            {ACTIVE_WATER_SCOPE.financialYearLabel}
          </p>
          <h1><Label>Data &amp; Research</Label></h1>
          <p className="eco-hero-description">
            <Label>Explore district coverage and official water testing records from the Jal Jeevan Mission.</Label>
          </p>
          <div className="eco-hero-actions">
            <a
              href="#district-coverage"
              className="eco-action eco-action-primary"
            >
              <Label>Explore districts</Label> <ArrowDown aria-hidden="true" size={16} />
            </a>
            <Link
              href="/water-quality"
              className="eco-action eco-action-secondary"
            >
              <Label>View measurements</Label> <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </div>
      </header>
      <ResearchSections>
      <section
        className="eco-overview-section"
        aria-labelledby="statewide-totals"
      >
        <div className="eco-section-heading">
          <h2 id="statewide-totals"><Label>Statewide testing</Label></h2>
          {districtReports && (
            <p>
              <CalendarDays aria-hidden="true" size={15} /> <Label>Snapshot captured</Label>{" "}
              <LocalDay value={captureDay}/>
            </p>
          )}
        </div>
        {districtReports ? (
          <div className="eco-metric-grid">
            {metrics.map(
              ({ report, field, label, baseline, context, Icon }) => (
                <article className="eco-metric" key={report}>
                  <div className="eco-metric-top">
                    <span className="eco-metric-icon">
                      <Icon aria-hidden="true" size={19} strokeWidth={1.75} />
                    </span>
                    <a
                      href={districtReports[report].source_url}
                      aria-label={`Open WQMIS ${report} source report`}
                    >
                      {report} <ArrowUpRight aria-hidden="true" size={13} />
                    </a>
                  </div>
                  <h3><Label>{label}</Label></h3>
                  <p className="eco-metric-number">
                    {displayCount(districtReports[report].totals[field])}
                  </p>
                  <p className="eco-metric-caption">
                    {baseline &&
                      districtReports[report].totals[baseline] != null &&
                      `${displayCount(districtReports[report].totals[baseline])} `}
                    <Label>{context}</Label>
                  </p>
                </article>
              ),
            )}
          </div>
        ) : (
          <p role="status"><Label>WQMIS snapshot unavailable.</Label></p>
        )}
      </section>
      <section className="eco-overview-section">
        <div className="eco-section-heading"><h2><Label>Research tools</Label></h2></div>
      <nav
        aria-label="Research tools"
        className="research-tools"
      >
        {[
          ["/analytics", "Detailed analytics"],
          ["/water-quality", "Raw observations"],
          ["/groundwater", "Historical groundwater and maps"],
          ["/research/map", "Advanced map layers"],
          ["/sources", "Data sources"],
          ["/brief", "Situation brief and exports"],
          ["/laboratories", "Laboratories"],
        ].map(([href, label]) => (
          <Link className="eco-page-action" key={href} href={href}>
            <Label>{label}</Label> <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      </section>
      <div className="eco-overview-section">
      <details className="eco-surface p-4 my-4">
        <summary className="font-semibold cursor-pointer">JJM WQMIS · <Label>All dates</Label> · {coverage.districts.reduce((sum,d)=>sum+d.samples,0)} <Label>samples</Label> · {coverage.districts.length} <Label>districts</Label> · <LocalDay value={coverage.captured}/></summary>
        <p><Label>All stored JJM sample dates at capture. Yadgir accounts for most samples. This uneven distribution cannot describe statewide water quality. The financial-year testing totals below use a different dataset.</Label></p>
        {coverage.districts.map(d=><div className="eco-value-row" key={d.district}>{d.district} · {d.samples}{d.conflicts>0 && <> · {d.conflicts} <Label>date conflicts</Label></>}</div>)}
      </details>
      <div className="eco-overview-section eco-coverage-layout">
        <DistrictCoverage districts={districtTable} />
        <section
          className="eco-coverage-note"
          aria-labelledby="coverage-note-title"
        >
          <span className="eco-metric-icon">
            <Beaker aria-hidden="true" size={20} />
          </span>
          <h2 id="coverage-note-title"><Label>How to read this data</Label></h2>
          <p>
            <Label>WQMIS counts describe reported testing activity. Individual results and field screening are available separately.</Label>
          </p>
          <Link href="/sources">
            <Label>Sources and coverage</Label> <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </section>
      </div>
      </div>
      <div className="eco-overview-section"><PublicExport /></div>
      </ResearchSections>
    </>
  );
}
