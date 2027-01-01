"use client";

import {DistrictOverview} from "./DistrictOverview";
import {readPlace} from "@/lib/selectedPlace";
import {Label} from "@/context/LanguageContext";
import {useLanguage} from "@/context/LanguageContext";
import { useState,useEffect } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { displayCount } from "./ReleaseLayout";

export function DistrictAnalytics({ districts,initial,meta }) {
  const {lang}=useLanguage();
  const t=(en,kn)=>lang==="kn"?kn:en;
  const [name,setName]=useState(initial);
  useEffect(()=>{
    if(initial || new URLSearchParams(window.location.search).has("district")) return;
    const timer=setTimeout(()=>setName(value=>value || readPlace()?.district || ""),0);
    return ()=>clearTimeout(timer);
  },[initial]);
  const selected=districts.find(row=>row.name===name);
  const [other,setOther]=useState("");
  const second=districts.find(row=>row.name===other && other!==name);
  const pair=selected && second ? [selected,second] : [];
  const scale=Math.max(1,...pair.flatMap(row=>[row.planned,row.achieved]).filter(Number.isFinite));
  const [order, setOrder] = useState("name");
  const rows = [...districts].sort((a, b) => order === "name"
    ? a.name.localeCompare(b.name)
    : b[order] - a[order] || a.name.localeCompare(b.name));
  return <>
    <label className="eco-field">{t("District","ಜಿಲ್ಲೆ")}
      <select className="eco-select" value={name} onChange={e=>{
        const next=districts.find(row=>row.name===e.target.value);
        setOther("");
        setName(next?.name || "");
        window.history.replaceState(null,"",next?"/analytics?district="+next.id:"/analytics?district=");
      }}>
        <option value="">{t("Select district","ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ")}</option>
        {districts.map(row=><option key={row.name}>{row.name}</option>)}
      </select>
    </label>
    {selected && <section className="eco-figure my-4 space-y-3">
      <label className="eco-field">{t("Compare test activity with","ಪರೀಕ್ಷೆಗಳ ಸಂಖ್ಯೆಯನ್ನು ಹೋಲಿಸಿ")}
        <select className="eco-select" value={second?.name || ""} onChange={e=>setOther(e.target.value)}>
          <option value="">{t("Choose another district","ಇನ್ನೊಂದು ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ")}</option>
          {districts.filter(row=>row.name!==name).map(row=><option key={row.id}>{row.name}</option>)}
        </select>
      </label>
      {second && <div className="district-pair space-y-4" aria-live="polite">
        {pair.map(row=><div key={row.id}><strong>{row.name}</strong>
          {["planned","achieved"].map(key=><div key={key} className="mt-2">
            <div className="flex justify-between gap-2 text-sm"><span>{key==="planned"?t("Planned","ಯೋಜಿತ ಪರೀಕ್ಷೆಗಳು"):t("Achieved","ನಡೆಸಿದ ಪರೀಕ್ಷೆಗಳು")}</span>
              <b>{Number.isFinite(row[key])?displayCount(row[key]):t("Unavailable","ಲಭ್ಯವಿಲ್ಲ")}</b></div>
            {Number.isFinite(row[key]) && <div aria-hidden="true" className="h-3 rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{width:100*row[key]/scale+"%",background:key==="planned"?"#508198":"#146246"}}/>
            </div>}
          </div>)}
        </div>)}
        <p className="text-sm">{t("These counts show testing activity. They cannot tell you which district has safer water.","ಈ ಸಂಖ್ಯೆಗಳು ಪರೀಕ್ಷೆಗಳ ಪ್ರಮಾಣವನ್ನು ತೋರಿಸುತ್ತವೆ. ಯಾವ ಜಿಲ್ಲೆಯ ನೀರು ಹೆಚ್ಚು ಸುರಕ್ಷಿತ ಎಂದು ಇವುಗಳಿಂದ ತಿಳಿಯುವುದಿಲ್ಲ.")}</p>
      </div>}
    </section>}
    {selected ? <DistrictOverview key={selected.id} row={selected} meta={meta} kn={lang==="kn"}/> :
      <p className="my-3">{t("Choose a district to see test activity, published samples and laboratory listings.","ಪರೀಕ್ಷೆಗಳ ವಿವರ, ಪ್ರಕಟಿತ ಮಾದರಿಗಳು ಮತ್ತು ಪ್ರಯೋಗಾಲಯಗಳ ಪಟ್ಟಿಗಾಗಿ ಜಿಲ್ಲೆಯನ್ನು ಆಯ್ಕೆಮಾಡಿ.")}</p>}
    <details><summary className="cursor-pointer py-3">{t("Compare all districts","ಎಲ್ಲ ಜಿಲ್ಲೆಗಳನ್ನು ಹೋಲಿಸಿ")}</summary>
    <div className="flex flex-wrap items-end justify-between gap-3 pb-4">
      <h2 className="eco-card-title"><Label>Planned and achieved tests</Label></h2>
      <label className="eco-field"><Label>Sort districts</Label>
        <select className="eco-select" value={order} onChange={event => setOrder(event.target.value)}>
          <option value="name"><Label>District name</Label></option>
          <option value="planned"><Label>Most tests planned</Label></option>
          <option value="achieved"><Label>Most tests achieved</Label></option>
        </select>
      </label>
    </div>
    <details><summary className="cursor-pointer">{t("Show chart","ರೇಖಾಚಿತ್ರ ತೋರಿಸಿ")}</summary><figure className="eco-figure">
      <figcaption className="sr-only"><Label>Number of planned and achieved tests by district</Label></figcaption>
      <div className="h-[54rem] w-full min-w-0">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <BarChart layout="vertical" data={rows} margin={{ right: 14, bottom: 20 }}>
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <XAxis type="number" tickCount={4} tickFormatter={displayCount} tick={{ fontSize: 10 }} label={{ value: t("Number of tests","ಪರೀಕ್ಷೆಗಳ ಸಂಖ್ಯೆ"), position: "insideBottom", offset: -9, fontSize: 11 }} />
            <YAxis type="category" dataKey="name" width={112} interval={0} tick={{ fontSize: 10 }} />
            <Tooltip wrapperClassName="eco-chart-tooltip" formatter={displayCount} />
            <Legend verticalAlign="top" />
            <Bar dataKey="planned" name={t("Planned","ಯೋಜಿತ")} fill="#557e84" isAnimationActive={false} />
            <Bar dataKey="achieved" name={t("Achieved","ನಡೆಸಿದ ಪರೀಕ್ಷೆಗಳು")} fill="#175941" isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure></details>
    <details open className="mt-5 overflow-x-auto">
      <summary className="cursor-pointer font-medium">{t("View data table","ಮಾಹಿತಿಯ ಕೋಷ್ಟಕ ನೋಡಿ")}</summary>
      <table className="mt-2 w-full text-left text-sm">
        <thead><tr><th scope="col"><Label>District</Label></th><th scope="col">{t("Planned","ಯೋಜಿತ")}</th><th scope="col">{t("Achieved","ನಡೆಸಿದ ಪರೀಕ್ಷೆಗಳು")}</th></tr></thead>
        <tbody>{rows.map(row => <tr className="border-t border-emerald-950/10" key={row.name}>
          <th scope="row" className="py-2 font-medium">{row.name}</th><td>{displayCount(row.planned)}</td><td>{displayCount(row.achieved)}</td>
        </tr>)}</tbody>
      </table>
    </details>
    </details>
  </>;
}
