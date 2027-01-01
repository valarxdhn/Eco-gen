"use client";

import { useMemo, useState, useId } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from "recharts";
import { useLanguage, Label } from "@/context/LanguageContext";
import { observationSeries } from "@/lib/observationSeries";

import { explain } from "@/lib/ecogene-ai/education";

const topics = new Map([
  ["groundwater level","levelMeasurement"], ["ph","pH"], ["tds","TDS"],
  ["total dissolved solids","TDS"], ["nitrate","nitrate"], ["fluoride","fluoride"],
  ["arsenic","arsenic"], ["iron","iron"], ["turbidity","turbidity"],
  ["total hardness","hardness"], ["chloride","chloride"],
  ["electrical conductivity","conductivity"], ["ec","conductivity"],
]);

const day = 86400000;
const iso = time => new Date(time).toISOString().slice(0,10);

export function ObservationChart({ points, title, unit, parameter, station }) {
  const kn = useLanguage().lang === "kn";
  const t = (en,ka) => kn ? ka : en;
  const [years, setYears] = useState(0);
  const [dots, setDots] = useState(false);
  const id = useId();
  const { rows, comparable, last, min, max, difference } = observationSeries(points, years);
  const dates = useMemo(()=>[false,true].map(short=>new Intl.DateTimeFormat(kn?"kn-IN":"en-IN", {
    month:"short",year:short?"2-digit":"numeric",day:short?undefined:"numeric",timeZone:"UTC",
  })),[kn]);
  const format = (time,short=false) => dates[short?1:0].format(time);
  if (!last) return <figure className="eco-figure"><figcaption>{title}</figcaption>
    <p><Label>No reported values for this selection.</Label></p></figure>;
  const topic = topics.get(parameter?.trim().toLowerCase());
  const line = comparable && !dots;
  const Chart = line ? LineChart : ScatterChart;
  const label = t("Reading","ಅಳತೆ");
  const date = t("Observation date","ಅಳತೆಯ ದಿನಾಂಕ");
  const latest = rows.length===1 || rows.at(-2).time!==last.time;
  const cell = value => '"' + String(value).replace(/^[\s]*[=+@-]/, "'$&").replaceAll('"','""') + '"';
  const csv = ["station,parameter,date,value,unit,agency",...rows.map(p=>
    [cell(station),cell(parameter),iso(p.time),p.value,cell(unit),"CGWB"].join(","))].join("\r\n");
  return <figure className="eco-figure reading-trend" aria-labelledby={id}>
    <figcaption id={id}>{title}{parameter !== "Groundwater level" && <> · <Label>{parameter}</Label></>}</figcaption>
    {topic && <details className="home-area-fields">
      <summary>{t("What does this measure?","ಈ ಅಳತೆಯ ಅರ್ಥವೇನು?")}</summary>
      <p>{explain({topic,lang:kn?"kn":"en",simple:true})}</p>
    </details>}
    <div className="flex items-end justify-between flex-wrap gap-2">
      <div>
        <p className="text-sm">{latest ? t("Latest in view","ಇಲ್ಲಿನ ಇತ್ತೀಚಿನ ಅಳತೆ") : t("Multiple readings on the latest day","ಕೊನೆಯ ದಿನ ಹಲವು ಅಳತೆಗಳಿವೆ")}</p>
        {latest && <strong className="text-2xl text-emerald-900">{last.value} {unit}</strong>}
        <p>{format(last.time)}</p>
      </div>
      <label className="eco-field">{t("Period ending on this date","ಈ ದಿನಕ್ಕೆ ಕೊನೆಗೊಳ್ಳುವ ಅವಧಿ")}
        <select className="eco-select" value={years} onChange={e=>setYears(Number(e.target.value))}>
          <option value="0">{t("All loaded dates","ಲಭ್ಯ ದಿನಾಂಕಗಳು")}</option>
          <option value="1">{t("12 months","12 ತಿಂಗಳು")}</option>
          <option value="5">{t("5 years","5 ವರ್ಷ")}</option>
        </select>
      </label>
    </div>
    <div className="trend-stats" role="status">
      <span>{t("Readings","ಅಳತೆಗಳು")}<b>{rows.length}</b></span>
      <span>{t("Low","ಕನಿಷ್ಠ")}<b>{min} {unit}</b></span>
      <span>{t("High","ಗರಿಷ್ಠ")}<b>{max} {unit}</b></span>
    </div>
    {comparable ? <p>{t("First to last change","ಮೊದಲ ಮತ್ತು ಕೊನೆಯ ಅಳತೆಯ ವ್ಯತ್ಯಾಸ")} · <b>{difference>0?"+":""}{difference} {unit}</b> · {format(rows[0].time)} – {format(last.time)}</p>
      : <p>{rows.length===1 ? t("One reading cannot show a trend.","ಒಂದೇ ಅಳತೆಯಿಂದ ಬದಲಾವಣೆ ತಿಳಿಯುವುದಿಲ್ಲ.") : t("Same-day measurements are shown separately. No change is calculated.","ಒಂದೇ ದಿನದ ಅಳತೆಗಳನ್ನು ಪ್ರತ್ಯೇಕವಾಗಿ ತೋರಿಸಲಾಗಿದೆ. ವ್ಯತ್ಯಾಸ ಲೆಕ್ಕ ಹಾಕಿಲ್ಲ.")}</p>}
    {rows.length > 1 && <>
      <div className="h-56 min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <Chart key={line?"line":"points"} data={rows} margin={{top:12,right:22,bottom:0,left:0}}>
            <CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#cbddd4"/>
            <XAxis dataKey="time" name={date} type="number" domain={[rows[0].time-day,last.time+day]}
              tickFormatter={time=>format(time,true)} minTickGap={20} tick={{fontSize:11}}/>
            <YAxis dataKey="value" name={label} type="number" width={52} domain={["auto","auto"]} tick={{fontSize:11}}/>
            <Tooltip content={({active,payload})=>{
              const p = payload?.[0]?.payload;
              return active && p ? <div className="eco-figure">{format(p.time)}<br/><strong>{p.value} {unit}</strong></div> : null;
            }}/>
            {line ? <Line dataKey="value" stroke="#146246" strokeWidth={2.5} dot={{r:3,fill:"#146246"}} activeDot={{r:5}} isAnimationActive={false}/> :
              <Scatter data={rows} fill="#146246" isAnimationActive={false}/>}
          </Chart>
        </ResponsiveContainer>
      </div>
      {comparable && <label className="inline-flex items-center gap-2 min-h-11"><input type="checkbox" checked={dots} onChange={e=>setDots(e.target.checked)}/>{t("Show points only","ಬಿಂದುಗಳನ್ನು ಮಾತ್ರ ತೋರಿಸಿ")}</label>}
      {line && <p>{t("Dots mark recorded values. Lines only connect those dates.","ಬಿಂದುಗಳು ನಿಜವಾದ ಅಳತೆಗಳು. ರೇಖೆಗಳು ಆ ದಿನಾಂಕಗಳನ್ನು ಮಾತ್ರ ಜೋಡಿಸುತ್ತವೆ.")}</p>}
    </>}
    <details className="home-area-fields">
      <summary>{t("Readings and CSV","ಅಳತೆಗಳು ಮತ್ತು CSV")}</summary>
      <a className="eco-page-action" download="CGWB-readings.csv" href={"data:text/csv;charset=utf-8,"+encodeURIComponent(csv)}>{t("Download displayed readings","ತೋರಿಸಿದ ಅಳತೆಗಳನ್ನು ಡೌನ್‌ಲೋಡ್ ಮಾಡಿ")} ({rows.length})</a>
      <div className="max-h-56 overflow-auto"><table className="w-full text-left"><thead><tr><th>{date}</th><th>{label} ({unit})</th></tr></thead>
        <tbody>{rows.map((p,i)=><tr className="border-t" key={i}><td>{format(p.time)}</td><td>{p.value}</td></tr>)}</tbody></table></div>
    </details>
  </figure>;
}
