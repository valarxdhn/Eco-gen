"use client";

import { useState } from "react";
import { ShieldCheck, GraduationCap } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { ReportReview } from "./ReportReview";

export function AdminDashboard({ authorized, examples }) {
  const kn = useLanguage().lang === "kn";
  const t = (en,ka) => kn ? ka : en;
  const [practice,setPractice] = useState(false);
  const [pending,setPending] = useState(false);
  const [failed,setFailed] = useState(false);
  async function session(event) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    setPending(true);
    setFailed(false);
    try {
      const response = await fetch("/api/auth/session", authorized ? {
        method:"DELETE", signal:AbortSignal.timeout(15000)
      } : {
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(Object.fromEntries(new FormData(form))),signal:AbortSignal.timeout(15000)
      });
      const data=await response.json();
      if (!response.ok || (authorized ? data.authenticated!==false : data.role!=="admin")) throw Error();
      window.location.replace("/admin");
    } catch {
      if (!authorized) form.reset();
      setPending(false);
      setFailed(true);
    }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="flex items-center gap-2 text-emerald-800 font-semibold"><ShieldCheck size={18} aria-hidden="true"/>
          {practice?t("Practice dashboard","ಅಭ್ಯಾಸ ಪುಟ"):t("Administrator workspace","ನಿರ್ವಾಹಕರ ವಿಭಾಗ")}</p>
        <h1 className="text-2xl sm:text-3xl font-bold mt-2">{t("Community reports","ಸಮುದಾಯದ ವರದಿಗಳು")}</h1>
      </div>
      {practice && <button className="eco-page-action" onClick={()=>setPractice(false)}>{t("Exit demo","ಅಭ್ಯಾಸ ಮುಗಿಸಿ")}</button>}
      {authorized && <button className="eco-page-action" disabled={pending} onClick={session}>{t("Sign out","ಲಾಗ್ ಔಟ್ ಮಾಡಿ")}</button>}
    </div>
    {failed && <p role="alert">{authorized?t("Sign out unconfirmed. Please try again.","ಮತ್ತೆ ಲಾಗ್ ಔಟ್ ಮಾಡಿ."):t("Could not verify administrator access. Check your credentials and try again.","ನಿರ್ವಾಹಕರ ಪ್ರವೇಶ ದೃಢಪಟ್ಟಿಲ್ಲ. ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.")}</p>}
    {practice ? <>
      <p className="eco-figure font-semibold text-emerald-900" role="status">{t("Demo only · Fictional reports. Changes disappear when you leave or refresh. No real reports are accessed.","ಅಭ್ಯಾಸಕ್ಕೆ ಮಾತ್ರ · ಇವು ಕಾಲ್ಪನಿಕ ವರದಿಗಳು. ಪುಟದಿಂದ ಹೊರಬಂದಾಗ ಅಥವಾ ಪುಟವನ್ನು ಮರುತೆರೆದಾಗ ಬದಲಾವಣೆಗಳು ಅಳಿಯುತ್ತವೆ. ನಿಜವಾದ ವರದಿಗಳನ್ನು ಇಲ್ಲಿ ತೋರಿಸುವುದಿಲ್ಲ.")}</p>
      <ReportReview key="practice" examples={examples} dashboard/>
    </> : authorized ? <ReportReview key="private" dashboard/> :
      <div className="grid gap-5 lg:grid-cols-2 items-start">
        <section className="eco-surface p-5 space-y-4">
          <GraduationCap className="text-emerald-800" aria-hidden="true"/>
          <h2 className="eco-card-title">{t("Try a practice review","ವರದಿ ಪರಿಶೀಲನೆಯ ಅಭ್ಯಾಸ")}</h2>
          <p>{t("Explore sample reports and try updating their status. No account required.","ಮಾದರಿ ವರದಿಗಳನ್ನು ನೋಡಿ ಅವುಗಳ ಸ್ಥಿತಿ ಬದಲಿಸಿ. ಖಾತೆ ಬೇಕಿಲ್ಲ.")}</p>
          <button className="eco-action eco-action-primary" disabled={pending} onClick={()=>{setFailed(false);setPractice(true);}}>{t("Open demo","ಅಭ್ಯಾಸ ಆರಂಭಿಸಿ")}</button>
        </section>
        <form className="eco-surface p-5 space-y-4" onSubmit={session}>
          <h2 className="eco-card-title">{t("Administrator sign in","ನಿರ್ವಾಹಕರ ಪ್ರವೇಶ")}</h2>
          <p>{t("Real reports are private. Only approved administrators can review them.","ನಿಜವಾದ ವರದಿಗಳು ಖಾಸಗಿ. ಅನುಮತಿ ಇರುವ ನಿರ್ವಾಹಕರು ಮಾತ್ರ ಪರಿಶೀಲಿಸಬಹುದು.")}</p>
          <label className="eco-field">{t("Email","ಇಮೇಲ್")}<input className="eco-select" name="email" type="email" autoComplete="username" required/></label>
          <label className="eco-field">{t("Password","ಗುಪ್ತಪದ")}<input className="eco-select" name="password" type="password" autoComplete="current-password" required maxLength={128}/></label>
          <button className="eco-page-action" disabled={pending}>{pending?t("Checking…","ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"):t("Sign in","ಲಾಗಿನ್ ಮಾಡಿ")}</button>
        </form>
      </div>}
  </div>;
}
