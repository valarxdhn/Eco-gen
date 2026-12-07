const BWSSB_SOURCE = "https://github.com/Vonter/bwssb-water-quality/tree/deafe57196b97852287642b1172729f3e6f68a9e";
const BWSSB_CSV = "https://raw.githubusercontent.com/Vonter/bwssb-water-quality/deafe57196b97852287642b1172729f3e6f68a9e/data/bwssb-water-quality-long.csv.zip";
const POTABILITY_SOURCE = "https://github.com/siddharth271101/Water-Quality-Analysis/tree/9d7e869ee82748afe0979f9ad8fbeb16ad29d53c";

const BWSSB_PARAMETER_COUNTS = [
  ["pH", 31624], ["Ammoniacal nitrogen", 31308], ["Total nitrogen", 31299], ["Total suspended solids", 30368],
  ["Biochemical oxygen demand", 29077], ["Colour", 28417], ["Chemical oxygen demand", 27317],
  ["Temperature", 25302], ["Dissolved oxygen", 19116], ["Total phosphorus", 2539],
];
const BENCHMARK = [
  { label: "Gaussian naïve Bayes", confusion: [[349, 51], [207, 49]] },
  { label: "Majority class baseline", confusion: [[400, 0], [256, 0]] },
];

const percent = (fraction) => `${(100 * fraction).toFixed(1)}%`;
const number = (value) => value.toLocaleString("en-IN");

function BwssbArchive() {
  return (
    <section aria-labelledby="bwssb-archive-title" className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
      <h2 id="bwssb-archive-title" className="text-lg font-bold text-[#101C2C]">BWSSB treated sewage monitoring</h2>
      <p className="text-sm text-[#3D566B]">
        Archive coverage from 28 treatment plants · 31,651 station timestamps · Latest archived observation 23 July 2026, 16:30 IST.
      </p>
      <figure className="mt-4">
        <figcaption className="mb-2 text-sm font-semibold">Reported fields out of {number(31651)} station timestamps</figcaption>
        <ul className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {BWSSB_PARAMETER_COUNTS.map(([label, count]) => (
            <li key={label} className="text-sm">
              <span className="flex justify-between gap-2"><span>{label}</span><span>{number(count)}</span></span>
              <meter className="w-full" aria-hidden="true" min={0} max={31651} value={count} />
            </li>
          ))}
        </ul>
      </figure>
      <p className="mt-3 text-sm text-[#3D566B]">Counts include populated source fields. Flow is omitted because its published unit is unresolved.</p>
      <p className="mt-2 text-sm">
        Source: <a className="underline" href="https://tpro.telsys.in/tpportal/bwssb">BWSSB monitoring portal</a>
        {" · "}<a className="underline" href={BWSSB_SOURCE}>Archive by Vivek Matthew (Vonter)</a>
        {" · "}<a className="underline" href={BWSSB_CSV}>Source CSV</a>
        {" · "}<a className="underline" href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>
      </p>
      <p className="mt-1 text-xs text-[#3D566B]">The archive identifies BWSSB as the rights holder for some individual contents.</p>
    </section>
  );
}

function PotabilityBenchmark() {
  return (
    <section aria-labelledby="potability-benchmark-title" className="rounded-lg border border-[#D5E0E8] bg-white p-4 shadow-xs">
      <h2 id="potability-benchmark-title" className="text-lg font-bold text-[#101C2C]">Experimental water potability model</h2>
      <p className="text-sm text-[#3D566B]">
        Educational benchmark on 656 held out rows from a public ML dataset. The dataset has no verified sampling sites or dates. Use these scores only to compare models on this file.
      </p>
      <figure className="mt-4">
        <figcaption className="mb-2 text-sm font-semibold">Accuracy against the dataset’s labels</figcaption>
        <ul className="grid gap-3 md:grid-cols-2">
          {BENCHMARK.map(({ label, confusion: [[tn, fp], [fn, tp]] }) => {
            const accuracy = (tn + tp) / (tn + fp + fn + tp);
            return (
              <li key={label} className="rounded border border-[#D5E0E8] p-3 text-sm">
                <p className="flex justify-between gap-2 font-semibold"><span>{label}</span><span>{percent(accuracy)}</span></p>
                <meter className="w-full" min={0} max={1} value={accuracy} aria-hidden="true" />
                <p>Label 1 recall {percent(tp / (tp + fn))} · {tp} of {tp + fn} identified</p>
              </li>
            );
          })}
        </ul>
      </figure>
      <p className="mt-3 text-sm">
        <a className="underline" href={POTABILITY_SOURCE}>Audited CSV repository</a>
        {" · "}<a className="underline" href="https://www.kaggle.com/datasets/adityakadiwal/water-potability">Original dataset listing</a>
      </p>
    </section>
  );
}

export function AdditionalWaterDataAudit() {
  return <><BwssbArchive /><PotabilityBenchmark /></>;
}
