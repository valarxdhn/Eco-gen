"use client";
import Link from "next/link";
import {useState} from "react";
import {useLanguage} from "@/context/LanguageContext";

export function PublicExport(){
  const kn=useLanguage().lang==="kn";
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
    <h2 className="eco-card-title">{kn?"ಸಾರ್ವಜನಿಕ ಅಳತೆಗಳ CSV":"Public government readings CSV"}</h2>
    <p>{kn?"ಈ ಪಟ್ಟಿಯಲ್ಲಿ JJM ಮಾದರಿಗಳಿಲ್ಲ. ನೀರಿನ ಪರೀಕ್ಷೆಯ ಪುಟದಲ್ಲಿ ಈ ಪುಟದ ಅಥವಾ ಆಯ್ದ ಎಲ್ಲ ಮಾದರಿಗಳನ್ನು ಪಡೆಯಬಹುದು.":"This series excludes JJM portal records. For JJM results, download the displayed page or all filtered samples from Water quality."}</p>
    <Link className="underline" href="/water-quality">{kn?"ಮಾದರಿಗಳಿಗೆ ಹೋಗಿ":"View samples"}</Link>{" "}
    <button className="eco-page-action" disabled={state==="loading"} onClick={preview}>{kn?"ದಾಖಲೆಗಳ ಸಂಖ್ಯೆ ಪರಿಶೀಲಿಸಿ":"Check eligible rows"}</button>
    <p role="status">{state==="failed"?(kn?"ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Count unavailable. Try again."):
      state==="loading"?(kn?"ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…":"Checking…"):state===0?(kn?"ಈ ಪಟ್ಟಿಯಲ್ಲಿ ಅರ್ಹ ಅಳತೆಗಳಿಲ್ಲ.":"No eligible readings in this series."):
      state>0 && <a className="underline" href="/api/readings?source=gov&format=csv">{kn?"CSV ಪಡೆಯಿರಿ":"Download CSV"} · {Math.min(state,500)} / {state}</a>}</p>
  </section>;
}
