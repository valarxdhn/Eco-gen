"use client";
import Link from "next/link";
import {SampleDownload} from "./ObservationInfo";
import {useState} from "react";
import {useLanguage} from "@/context/LanguageContext";

export function PublicExport(){
  const kn=useLanguage().lang==="kn";
  const [samples,setSamples]=useState(null);
  const url="/api/water-quality/samples?source=laboratory&page=1&limit=12";
  async function checkSamples(){
    setSamples("loading");
    try{
      const response=await fetch(url,{signal:AbortSignal.timeout(18000)});
      const data=await response.json();
      if(!response.ok || !Number.isSafeInteger(data.total) || data.total<0 ||
        !Array.isArray(data.samples) || data.samples.length!==Math.min(data.total,12) ||
        data.samples.some(row=>row.source!=="JJM_WQMIS" || row.sample_source!=="laboratory")) throw Error();
      setSamples(data);
    }catch{setSamples("failed")}
  }
  const [state,setState]=useState(null);
  async function preview(){
    setState("loading");
    try {
      const res=await fetch("/api/readings?source=gov&limit=1",{signal:AbortSignal.timeout(15000)});
      const {total}=await res.json();
      if(!res.ok || !Number.isInteger(total)) throw Error();
      setState(total);
    } catch {setState("failed")}
  }
  return <section className="mt-4 space-y-2">
    <h2 className="eco-card-title">{kn?"JJM ಕುಡಿಯುವ ನೀರಿನ ಪರೀಕ್ಷಾ ವರದಿಗಳು":"JJM drinking water laboratory samples"}</h2>
    <button className="eco-page-action" disabled={samples==="loading"} onClick={checkSamples}>
      {kn?"ಪ್ರಯೋಗಾಲಯದ ಮಾದರಿಗಳನ್ನು ಪರಿಶೀಲಿಸಿ":"Check available lab samples"}
    </button>
    <div role="status">{samples==="loading"?(kn?"ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Checking…"):
      samples==="failed"?(kn?"ಮಾದರಿಗಳನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Could not retrieve samples. Try again."):
      samples?.total===0?(kn?"ಮಾದರಿಗಳು ಲಭ್ಯವಿಲ್ಲ.":"No published laboratory samples."):
      samples?.total>0 && <p>{kn?"ಒಟ್ಟು ಮಾದರಿಗಳು":"Total samples"} · {samples.total} · {kn?"ಮೊದಲ ಪುಟದ ಮಾದರಿಗಳು":"First page"} · {samples.samples.length}</p>}
    </div>
    {samples?.total>0 && <>
      <p>{kn?"ಮೊದಲ ಪುಟದ ಮಾದರಿಗಳು ಅಥವಾ ಎಲ್ಲ ಮಾದರಿಗಳನ್ನು ಪಡೆಯಿರಿ. ಪ್ರತಿ ಪರೀಕ್ಷಾ ಅಂಶಕ್ಕೂ ಪ್ರತ್ಯೇಕ ಸಾಲು ಇರುತ್ತದೆ.":"Download the first page or all matching samples. Each parameter has its own row."}</p>
      <SampleDownload url={url} data={samples} kn={kn}/>
    </>}
    <h2 className="eco-card-title">{kn?"ಸಾರ್ವಜನಿಕ ಅಳತೆಗಳ CSV":"Public government readings CSV"}</h2>
    <p>{kn?"ಈ ಪ್ರತ್ಯೇಕ ಪಟ್ಟಿಯಲ್ಲಿ ಮಸುಕುತನ ಅಥವಾ TDS ಅಳತೆ ಅಗತ್ಯ. JJM ಮಾದರಿಗಳು ಮತ್ತು ಸಂಸ್ಕರಿಸಿದ ತ್ಯಾಜ್ಯ ನೀರಿನ ದಾಖಲೆಗಳು ಇದರಲ್ಲಿಲ್ಲ. ಸ್ಥಳವಾರು ಫಲಿತಾಂಶಗಳಿಗೆ ನೀರಿನ ಗುಣಮಟ್ಟ ಪುಟ ನೋಡಿ.":"This separate series requires published turbidity or TDS readings. JJM lab samples and treated sewage are excluded. Use Water quality to filter lab results by location."}</p>
    <Link className="underline" href="/water-quality">{kn?"ಮಾದರಿಗಳಿಗೆ ಹೋಗಿ":"View samples"}</Link>{" "}
    <button className="eco-page-action" disabled={state==="loading"} onClick={preview}>{kn?"ದಾಖಲೆಗಳ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ":"Check eligible rows"}</button>
    <p role="status">{state==="failed"?(kn?"ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Count unavailable. Try again."):
      state==="loading"?(kn?"ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Checking…"):state===0?(kn?"ಈ ಪಟ್ಟಿಯಲ್ಲಿ ಅರ್ಹ ಅಳತೆಗಳಿಲ್ಲ.":"No eligible readings in this series."):
      state>0 && <a className="underline" href="/api/readings?source=gov&format=csv">{kn?"CSV ಪಡೆಯಿರಿ":"Download CSV"} · {Math.min(state,500)} / {state}</a>}</p>
  </section>;
}
