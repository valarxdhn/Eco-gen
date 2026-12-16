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
import { displayCount, displayDay } from "@/components/ReleaseLayout";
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
            <CalendarDays aria-hidden="true" size={15} /> Financial year{" "}
            {ACTIVE_WATER_SCOPE.financialYearLabel}
          </p>
          <h1>Data &amp; Research</h1>
          <p className="eco-hero-description">
            Explore district coverage and official water testing records from
            the Jal Jeevan Mission.
          </p>
          <div className="eco-hero-actions">
            <a
              href="#district-coverage"
              className="eco-action eco-action-primary"
            >
              Explore districts <ArrowDown aria-hidden="true" size={16} />
            </a>
            <Link
              href="/water-quality"
              className="eco-action eco-action-secondary"
            >
              View measurements <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
        </div>
      </header>
      <section
        className="eco-overview-section"
        aria-labelledby="statewide-totals"
      >
        <div className="eco-section-heading">
          <h2 id="statewide-totals">Statewide testing</h2>
          {districtReports && (
            <p>
              <CalendarDays aria-hidden="true" size={15} /> Snapshot captured{" "}
              {displayDay(captureDay)}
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
                  <h3>{label}</h3>
                  <p className="eco-metric-number">
                    {displayCount(districtReports[report].totals[field])}
                  </p>
                  <p className="eco-metric-caption">
                    {baseline &&
                      districtReports[report].totals[baseline] != null &&
                      `Of ${displayCount(districtReports[report].totals[baseline])} `}
                    {context}
                  </p>
                </article>
              ),
            )}
          </div>
        ) : (
          <p role="status">WQMIS snapshot unavailable.</p>
        )}
      </section>
      <section className="eco-overview-section">
        <div className="eco-section-heading"><h2>Research tools</h2></div>
      <nav
        aria-label="Research tools"
        className="research-tools"
      >
        {[
          ["/analytics", "Detailed analytics"],
          ["/water-quality", "Raw observations"],
          ["/groundwater", "Historical groundwater and maps"],
          ["/research/map", "Advanced map layers"],
          ["/wqmis", "WQMIS records"],
          ["/sources", "Data sources"],
          ["/brief", "Situation brief and exports"],
          ["/api/readings?source=gov&format=csv", "Download public CSV"],
          ["/laboratories", "Laboratories"],
        ].map(([href, label]) => (
          <Link className="eco-page-action" key={href} href={href}>
            {label} <ArrowUpRight size={16} aria-hidden="true" />
          </Link>
        ))}
      </nav>
      </section>
      <div className="eco-overview-section eco-coverage-layout">
        <DistrictCoverage districts={districtTable} />
        <section
          className="eco-coverage-note"
          aria-labelledby="coverage-note-title"
        >
          <span className="eco-metric-icon">
            <Beaker aria-hidden="true" size={20} />
          </span>
          <h2 id="coverage-note-title">How to read this data</h2>
          <p>
            WQMIS counts describe reported testing activity. Individual results
            and field screening are available separately.
          </p>
          <Link href="/sources">
            Sources and coverage <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </section>
      </div>
    </>
  );
}
