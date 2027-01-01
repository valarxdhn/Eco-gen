"use client";
import {readPlace, rememberPlace} from "@/lib/selectedPlace";
import {useEffect,useState} from "react";
import {LocalDay} from "@/context/LanguageContext";
import Link from "next/link";
import {useLanguage} from "@/context/LanguageContext";
export function LabFinder({groups,initial,asOf}){
  const {lang}=useLanguage();
  const t=(en,kn)=>lang==="kn"?kn:en;
  const [district,setDistrict]=useState(initial);
  const [search,setSearch]=useState("");
  const [type,setType]=useState("");
  useEffect(()=>{
    if(initial) return;
    const timer=setTimeout(()=>setDistrict(readPlace()?.district || ""),0);
    return ()=>clearTimeout(timer);
  },[initial]);
  const row=groups.find(r=>r.district===district);
  const listings=(row?.facilities || []).filter(lab=>(!type || lab.type===type) &&
    [lab.name,lab.address,lab.type].join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  return <section className="cit-panel space-y-4">
    <h1 className="text-2xl font-bold">{t("Find a water testing lab","ನೀರು ಪರೀಕ್ಷಾ ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ")}</h1>
    <p>{t("Before travelling, ask the lab or local water authority about fees, sample acceptance, collection instructions and result times. Field kits are for screening only.","ಹೋಗುವ ಮೊದಲು ಶುಲ್ಕ, ಮಾದರಿ ಸ್ವೀಕಾರ, ಸಂಗ್ರಹ ವಿಧಾನ ಮತ್ತು ಫಲಿತಾಂಶದ ಸಮಯವನ್ನು ಪ್ರಯೋಗಾಲಯ ಅಥವಾ ಸ್ಥಳೀಯ ಜಲ ಪ್ರಾಧಿಕಾರದಿಂದ ತಿಳಿಯಿರಿ. ಕ್ಷೇತ್ರ ಪರೀಕ್ಷೆ ಪ್ರಾಥಮಿಕ ತಪಾಸಣೆ ಮಾತ್ರ.")}</p>
    <label className="eco-field">{t("District","ಜಿಲ್ಲೆ")}
      <select className="eco-select" value={district} onChange={e=>{setDistrict(e.target.value);rememberPlace({district:e.target.value});setSearch("");setType("")}}>
        <option value="">{t("Select district","ಜಿಲ್ಲೆ ಆಯ್ಕೆಮಾಡಿ")}</option>
        {groups.map(r=><option key={r.district}>{r.district}</option>)}
      </select>
    </label>
    {district && !row && <p role="status">{t("No directory for this district.","ಈ ಜಿಲ್ಲೆಗೆ ಪಟ್ಟಿ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
    {row && <div>
      <label>{t("Search by laboratory or town","ಪ್ರಯೋಗಾಲಯ ಅಥವಾ ಊರಿನ ಹೆಸರು ಹುಡುಕಿ")}
        <input type="search" value={search} onChange={e=>setSearch(e.target.value)} />
      </label>
      <label>{t("Laboratory type","ಪ್ರಯೋಗಾಲಯದ ವಿಧ")}
        <select value={type} onChange={e=>setType(e.target.value)}>
          <option value="">{t("All types","ಎಲ್ಲ ವಿಧಗಳು")}</option>
          {[...new Set(row.facilities.map(l=>l.type).filter(Boolean))].map(v=><option key={v}>{v}</option>)}
        </select>
      </label>
      <p role="status">{listings.length ? t("Listings","ಪ್ರಯೋಗಾಲಯಗಳು")+" · "+listings.length : t("No matches. Clear the filters or change district.","ಹೊಂದುವ ಮಾಹಿತಿ ಇಲ್ಲ. ಆಯ್ಕೆಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ ಅಥವಾ ಜಿಲ್ಲೆ ಬದಲಿಸಿ.")}</p>
      {(type || search) && <button onClick={()=>{setType("");setSearch("")}}>{t("Clear filters","ಆಯ್ಕೆಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ")}</button>}

      <a className="underline" href={row.reference}>{t("WQMIS district directory","WQMIS ಜಿಲ್ಲಾ ಪಟ್ಟಿ")}</a>
      {!row.facilities.length && <p>{t("No listings available.","ಮಾಹಿತಿ ಲಭ್ಯವಿಲ್ಲ.")}</p>}
      {listings.map(lab=><article key={lab.name+"|"+lab.address} className="my-3 rounded-xl border p-4 break-words">
        <h2 className="font-semibold">{lab.name}</h2><p>{lab.address}</p><p>{lab.type}</p>
        <details className="home-area-fields">
          <summary>{t("Contact and testing details","ಸಂಪರ್ಕ ಮತ್ತು ಪರೀಕ್ಷೆಯ ವಿವರಗಳು")}</summary>
          <FacilityDetails lab={lab} t={t} asOf={asOf}/>
        </details>
      </article>)}
    </div>}
    <Link className="eco-page-action" href={"/water-quality?source=laboratory&district="+encodeURIComponent(district)}>{district ? t("View district laboratory results","ಜಿಲ್ಲೆಯ ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶ ನೋಡಿ") : t("View statewide laboratory results","ರಾಜ್ಯದ ಪ್ರಯೋಗಾಲಯದ ಫಲಿತಾಂಶ ನೋಡಿ")}</Link>
  </section>;
}

// Only editorially confirmed entries bound to this exact facility can supply these fields.
function FacilityDetails({lab,t,asOf}){
  const info=lab.verification;
  if(!info || !/^https:\/\//.test(info.source) || !Number.isFinite(Date.parse(info.date)) || !asOf || info.date>asOf)
    return <p>{t("Contact, fees, tests and sample acceptance are unconfirmed. Check the WQMIS directory before travelling.","ಸಂಪರ್ಕ ವಿವರ, ಶುಲ್ಕ, ಪರೀಕ್ಷೆಗಳು ಮತ್ತು ಮಾದರಿ ಸ್ವೀಕಾರ ದೃಢಪಟ್ಟಿಲ್ಲ. ಹೋಗುವ ಮೊದಲು WQMIS ಪಟ್ಟಿಯಲ್ಲಿ ವಿಚಾರಿಸಿ.")}</p>;
  const unknown=t("Unconfirmed","ದೃಢಪಟ್ಟಿಲ್ಲ");
  return <div>
    <a className="underline" href={info.source}>{t("Verified","ದೃಢಪಡಿಸಿದ ದಿನ")} · <LocalDay value={info.date}/></a>
    <p>{t("Contact","ಸಂಪರ್ಕ")} · {info.phone && /^\+?[0-9 ]+$/.test(info.phone)?<a href={"tel:"+info.phone}>{info.phone}</a>:unknown}</p>
    <p>{t("Tests","ಪರೀಕ್ಷೆಗಳು")} · {info.services || unknown}</p>
    <p>{t("Sample acceptance","ಮಾದರಿ ಸ್ವೀಕಾರ")} · {info.intake || unknown}</p>
    <p>{t("Fees","ಶುಲ್ಕ")} · {info.fees ?? unknown}</p>
  </div>
}
