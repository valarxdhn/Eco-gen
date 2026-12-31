"use client";
import {useState} from "react";
import Link from "next/link";
import {useLanguage} from "@/context/LanguageContext";
export function LabFinder({groups,initial}){
  const {lang}=useLanguage();
  const t=(en,kn)=>lang==="kn"?kn:en;
  const [district,setDistrict]=useState(initial);
  const row=groups.find(r=>r.district===district);
  return <section className="cit-panel space-y-4">
    <h1 className="text-2xl font-bold">{t("Find affordable water testing","ಕೈಗೆಟುಕುವ ದರದಲ್ಲಿ ನೀರಿನ ಪರೀಕ್ಷೆ ಹುಡುಕಿ")}</h1>
    <p>{t("Before travelling, ask the lab or local water authority about fees, sample acceptance, collection instructions and result times. Field kits are for screening only.","ಹೋಗುವ ಮೊದಲು ಶುಲ್ಕ, ಮಾದರಿ ಸ್ವೀಕಾರ, ಸಂಗ್ರಹ ವಿಧಾನ ಮತ್ತು ಫಲಿತಾಂಶದ ಸಮಯವನ್ನು ಪ್ರಯೋಗಾಲಯ ಅಥವಾ ಸ್ಥಳೀಯ ಜಲ ಪ್ರಾಧಿಕಾರದಿಂದ ತಿಳಿಯಿರಿ. ಕ್ಷೇತ್ರ ಪರೀಕ್ಷೆ ಪ್ರಾಥಮಿಕ ತಪಾಸಣೆ ಮಾತ್ರ.")}</p>
    <label className="eco-field">{t("District","ಜಿಲ್ಲೆ")}
      <select className="eco-select" value={district} onChange={e=>setDistrict(e.target.value)}>
        <option value="">{t("Select district","ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ")}</option>
        {groups.map(r=><option key={r.district}>{r.district}</option>)}
      </select>
    </label>
    {row && <div aria-live="polite">
      <a className="underline" href={row.reference}>{t("WQMIS district directory","WQMIS ಜಿಲ್ಲಾ ಪಟ್ಟಿ")}</a>
      {!row.facilities.length && <p>{t("No listings available.","ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
      {row.facilities.map((lab,i)=><article key={i} className="my-3 rounded-xl border p-4 break-words">
        <h2 className="font-semibold">{lab.name}</h2><p>{lab.address}</p><p>{lab.type}</p>
        <p>{t("Fee not confirmed — contact lab","ಶುಲ್ಕ ದೃಢಪಟ್ಟಿಲ್ಲ — ಪ್ರಯೋಗಾಲಯವನ್ನು ಸಂಪರ್ಕಿಸಿ")}</p>
      </article>)}
    </div>}
    <Link className="eco-page-action" href={"/water-quality?source=laboratory&district="+encodeURIComponent(district)}>{t("View laboratory results","ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶ ನೋಡಿ")}</Link>
  </section>;
}
