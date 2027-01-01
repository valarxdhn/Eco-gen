"use client";

import { ReportTracker } from "./ReportTracker";
import {Label} from "@/context/LanguageContext";
import { submission, enqueue, reconcileQueue } from "@/lib/submission";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportStatusBadge } from "@/components/StatusBadges";
import { useLanguage } from "@/context/LanguageContext";

const CATEGORIES = [
  "Unusual water colour",
  "Unusual smell",
  "Visible particles",
  "Water supply concerns",
  "Other environmental concerns",
];

const OFFLINE_QUEUE_KEY = "ecogene_offline_reports_v1";

function readOfflineQueue() {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    if (parsed.some(item => !item.submission_id)) {
      const migrated = parsed.map(item => ({ ...item, submission_id: item.submission_id || crypto.randomUUID() }));
      writeOfflineQueue(migrated);
      return migrated;
    }
    return parsed;
  } catch {
    return [];
  }
}

function writeOfflineQueue(items) {
  try {
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
  } catch {
    return false;
  }
  return true;
}

export function ReportsClient({ blocks, initialDistrict="" }) {
  const { lang, t } = useLanguage();
  const [issued, setIssued] = useState([]);
  const [reports, setReports] = useState([]);
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [listFailed,setListFailed]=useState(false);
  const [syncBusy,setSyncBusy]=useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  const [title, setTitle] = useState("");
  const [area, setArea] = useState("");
  const [concernDate, setConcernDate] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const imageInput = useRef(null);
  const pending = useRef(null);
  const [website, setWebsite] = useState("");

  const [district, setDistrict] = useState(initialDistrict);
  const [block, setBlock] = useState("");
  const [service, setService] = useState("");
  const [draft, setDraft] = useState(null);
  const [drafting, setDrafting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const kn = lang === "kn";
  const details = { title, area, district, block, service, category, description,
    concern_date: concernDate, language_code: lang, website };
  const snapshot = JSON.stringify(details);
  const current = draft?.snapshot === snapshot ? draft : null;

  async function prepareEmail(event) {
    if (!event.currentTarget.form.reportValidity() || !service || drafting) return;
    setDrafting(true);
    setError(null);
    try {
      const response = await fetch("/api/reports/draft", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: snapshot, signal: AbortSignal.timeout(30000),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setDraft({ ...result, snapshot });
    } catch (err) {
      setError(kn ? "ಪತ್ರದ ಕರಡು ಸಿದ್ಧವಾಗಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ. " + (err.message || "") : err.message || "Could not generate a draft. Please retry.");
    } finally { setDrafting(false); }
  }

  const loadReports = useCallback(async () => {
    setListFailed(false);
    setLoading(true);
    try {
      const res = await fetch("/api/reports", {signal:AbortSignal.timeout(12000)});
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to load community reports.");
      if(!Array.isArray(json.reports)) throw Error();
      setReports(json.reports);
    } catch {
      setListFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const syncing=useRef(false);
  const syncOfflineReports = useCallback(async () => {
    if(syncing.current) return;
    syncing.current=true;
    setSyncBusy(true);
    try {
    const queued = readOfflineQueue();
    if (queued.length === 0) return;

      const delivered=new Set(),conflicts=new Set();
      const receipts=[];
      for (const item of queued) {
        if (item.paused || conflicts.has(item.submission_id) || delivered.has(item.submission_id)) continue;
        try {
          const res = await fetch("/api/reports", {
            method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify(item),signal:AbortSignal.timeout(25000),
          });
          if (res.status===409) {
            conflicts.add(item.submission_id);
            setError((kn?"ಈ ವರದಿ ಈಗಾಗಲೇ ತಲುಪಿರಬಹುದು. ರಸೀದಿ ಪರಿಶೀಲಿಸಿ":"Possible duplicate. Check the original receipt before retrying")+" · "+item.submission_id);
            continue;
          }
          if (!res.ok) throw Error();
          const result = await res.json();
          const receipt = result.report?.id;
          if (receipt && result.trackingCode) setIssued(prev => [result.trackingCode, ...prev]);
          if (!receipt) throw Error();
          delivered.add(item.submission_id);
          receipts.push(receipt);
        } catch {
          setError(kn?"ಉಳಿಸಿದ ವರದಿ ಕಳುಹಿಸಲಾಗಿಲ್ಲ. ಸಂಪರ್ಕ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Saved report not confirmed. Check your connection and retry.");
        }
      }
      if (receipts.length) setSuccessMsg((kn?"ಪರಿಶೀಲನೆಗೆ ಸಲ್ಲಿಸಲಾಗಿದೆ":"Sent for review")+" · ID "+receipts.join(", "));
      // Include any new items queued while a request was in flight.
      const remaining=reconcileQueue(readOfflineQueue(),delivered,conflicts);
      if ((delivered.size || conflicts.size) && !writeOfflineQueue(remaining)) {
        setError(kn ? "ಉಳಿಸಿದ ವರದಿಗಳ ಪಟ್ಟಿ ನವೀಕರಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ." : "Could not update the saved queue. Check receipt IDs before retrying.");
        return;
      }
      setOfflineQueue(remaining);
      if (delivered.size) loadReports();
    } finally { syncing.current=false; setSyncBusy(false); }
  }, [loadReports, kn]);

  function forgetLocalCopy(id) {
    if(syncing.current || !window.confirm(kn?"ಈ ಸಾಧನದಲ್ಲಿರುವ ಪ್ರತಿಯನ್ನು ಮಾತ್ರ ತೆಗೆದುಹಾಕಬೇಕೇ?":"Remove this device’s saved copy? This cannot undo a submission."))return;
    const next=readOfflineQueue().filter(item=>item.submission_id!==id);
    if(writeOfflineQueue(next)){setOfflineQueue(next);setError(null);}
    else setError(kn?"ಸ್ಥಳೀಯ ಪ್ರತಿ ತೆಗೆದುಹಾಕಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.":"Could not remove the local copy.");
  }

  // Locale changes update retry messages, but must never trigger delivery.
  const syncOnConnection = useEffectEvent(() => syncOfflineReports());
  useEffect(() => {
    const id = setTimeout(() => {
      setOfflineQueue(readOfflineQueue());
      loadReports();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        syncOnConnection();
      }
    }, 0);

    const onOnline = () => {
      syncOnConnection();
    };
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(id);
      window.removeEventListener("online", onOnline);
    };
  }, [loadReports]);

  async function handleSubmit(e) {
    e.preventDefault();
    const send = e.nativeEvent.submitter?.value === "send";
    if (send && !current?.token) return;
    if (send && !window.confirm(kn ? "ವರದಿ ಸಲ್ಲಿಸಿ ಪರಿಶೀಲಿಸಿದ ಪತ್ರವನ್ನು "+current?.department.email+" ಗೆ ಕಳುಹಿಸಬೇಕೇ?" : "Submit this report and email the reviewed letter to " + current?.department.email + "?")) return;
    if (submitting) return;
    if(title.trim().length<4 || description.trim().length<10 || area.trim().length<3){
      setError(kn?"ಶೀರ್ಷಿಕೆಯಲ್ಲಿ ಕನಿಷ್ಠ 4, ಸ್ಥಳದಲ್ಲಿ 3 ಮತ್ತು ವಿವರದಲ್ಲಿ 10 ಅಕ್ಷರಗಳನ್ನು ನಮೂದಿಸಿ.":"Enter at least 4 characters for the title, 3 for the area and 10 for the description. Check for extra spaces.");
      return;
    }
    if (send && !navigator.onLine) {
      setError(kn?"ವರದಿ ಕಳುಹಿಸಲು ಇಂಟರ್ನೆಟ್ ಸಂಪರ್ಕ ಬೇಕು.":"Reconnect to send the reviewed report.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);
    setReceipt(null);

    const jsonPayload = {

      title,
      area: area.trim(), district, block,
      concern_date: concernDate,
      category,
      description,
      language_code: lang,
      website,
    };

    pending.current = submission(pending.current, jsonPayload, imageFile);
    jsonPayload.submission_id = pending.current.id;
    function saveLocally() {
      if (!window.confirm(kn ? "ಈ ಸಾಧನದಲ್ಲಿ ವರದಿ ಉಳಿಸಿ ಸಂಪರ್ಕ ಬಂದಾಗ EcoGene ಗೆ ಕಳುಹಿಸಬೇಕೇ? ಹಂಚಿಕೊಂಡ ಸಾಧನದಲ್ಲಿ ಉಳಿಸಬೇಡಿ." :
        "Save the report on this device and submit it to EcoGene when online? Avoid saving on a shared device.")) return false;
      const queue = enqueue(readOfflineQueue(), jsonPayload, writeOfflineQueue);
      if (!queue) {
        setError(kn ? "ವರದಿ ಉಳಿಸಲಾಗಿಲ್ಲ. ಸಂಪರ್ಕ ಬಂದಾಗ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ." : "Report not saved. Reconnect and retry.");
        return false;
      }
      setOfflineQueue(queue);
      setSuccessMsg(t.reports.savedOffline);
      return true;
    }

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (imageFile) { setError(lang === "kn" ? "ಫೋಟೋ ಕಳುಹಿಸಲು ಇಂಟರ್ನೆಟ್ ಅಗತ್ಯ." : "Reconnect to submit your photograph."); setSubmitting(false); return; }
      if (!saveLocally()) { setSubmitting(false); return; }
      pending.current = null;
      setDraft(null);
      setTitle("");
      setArea("");
      setDescription("");
      setImageFile(null);
      if (imageInput.current) imageInput.current.value = "";
      setSuccessMsg(t.reports.savedOffline);
      setSubmitting(false);
      return;
    }

    try {
      const formData = new FormData();
      formData.append("submission_id", jsonPayload.submission_id);
      formData.append("title", title);
      formData.append("area", area);
      formData.append("district", district);
      formData.append("block", block);
      if (send) {
        const { service, body, subject, expires, token } = current;
        formData.append("approved_letter", JSON.stringify({ service, body, subject, expires, token }));
      }
      formData.append("concern_date", concernDate);
      formData.append("category", category);
      formData.append("description", description);
      formData.append("language_code", lang);
      formData.append("website", website);
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const res = await fetch("/api/reports", { method: "POST", signal:AbortSignal.timeout(25000), body: formData });
      const json = await res.json().catch(()=>({}));
      if (res.status===409) {
        setError((kn?"ಈ ವರದಿ ಈಗಾಗಲೇ ತಲುಪಿರಬಹುದು. ರಸೀದಿ ಪರಿಶೀಲಿಸಿ":"Possible duplicate. Check the original receipt before retrying")+" · "+jsonPayload.submission_id);
        return;
      }
      if(res.status===429){
        setError(kn?"ಹಲವು ವಿನಂತಿಗಳು ಬಂದಿವೆ. ಒಂದು ನಿಮಿಷದ ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Too many requests. Wait a minute and retry with the same form.");
        return;
      }
      if (!res.ok || !json.report?.id) {
        setError((res.status===400 || res.status===413
          ? (kn?"ವರದಿಯ ವಿವರ ಮತ್ತು ಫೋಟೋ ಪರಿಶೀಲಿಸಿ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":json.error || "Check the form and photo before retrying.")
          : (kn?"ವರದಿ ತಲುಪಿದೆಯೇ ಎಂಬುದು ಖಚಿತವಾಗಿಲ್ಲ. ವಿವರ ಬದಲಿಸದೆ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.":"Submission unconfirmed. Retry without changing the form to reuse this ID.")+" · "+jsonPayload.submission_id));
        return;
      }

      setDraft(null);
      setTitle("");
      setArea("");
      setDescription("");
      setImageFile(null);
      if (imageInput.current) imageInput.current.value = "";
      pending.current = null;
      if (json.trackingCode) setIssued(prev => [json.trackingCode, ...prev]);
      setReceipt(current ? { ...current, delivery: json.delivery, id: json.report.id } : null);
      setSuccessMsg(t.reports.successOnline + " · ID " + json.report.id);
      await loadReports();
    } catch (err) {
      // Network failure fallback -> queue offline
      if (err.name === "TimeoutError" || ((send || imageFile) && err instanceof TypeError)) {
        setError((kn?"ಸಲ್ಲಿಕೆಯ ಸ್ಥಿತಿ ತಿಳಿದಿಲ್ಲ. ಮತ್ತೆ ಕಳುಹಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.":"Submission status unknown. Check before resubmitting.")+" · ID "+jsonPayload.submission_id);
      } else if (err instanceof TypeError && !imageFile) {
        setError(kn ? "ವರದಿ ತಲುಪಿದೆಯೇ ಎಂಬುದು ಖಚಿತವಾಗಿಲ್ಲ." : "Submission status unknown.");
        if (saveLocally()) {
          setError(null);
          pending.current=null;
          setTitle("");setArea("");setDescription("");setDraft(null);
        }
      } else {
        setError(kn ? "ವರದಿ ಸಲ್ಲಿಕೆಯನ್ನು ಖಚಿತಪಡಿಸಲಾಗಲಿಲ್ಲ. " + err.message : err.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="eco-page-title">
            {t.reports.title}
          </h1>
          <p className="mt-1 text-sm text-[#3D566B]">{t.reports.subtitle}</p>
        </div>


      </div>

      <ReportTracker issued={issued} kn={kn} />

      {offlineQueue.length > 0 && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-600 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
        >
          <span>
            <strong>{offlineQueue.length}</strong> {t.reports.offlinePendingBanner}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={syncBusy || offlineQueue.every(item=>item.paused)}
            onClick={syncOfflineReports}
            className="border-amber-700 text-xs text-amber-900"
          >
            {syncBusy?(kn?"ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…":"Sending…"):t.reports.syncNow}
          </Button>
          {offlineQueue.filter(item=>item.paused).map(item=><div className="w-full break-words" key={item.submission_id}>
            <p>{kn?"ಈ ವರದಿ ಈಗಾಗಲೇ ತಲುಪಿರಬಹುದು. ಮತ್ತೆ ಕಳುಹಿಸುವುದನ್ನು ನಿಲ್ಲಿಸಲಾಗಿದೆ. ರಸೀದಿ ಪರಿಶೀಲಿಸಿ.":"Possible duplicate. Automatic retries paused. Check your receipt."} · {item.submission_id}</p>
            <button type="button" className="eco-page-action" disabled={syncBusy} onClick={()=>forgetLocalCopy(item.submission_id)}>{kn?"ಸ್ಥಳೀಯ ಪ್ರತಿ ತೆಗೆದುಹಾಕಿ":"Remove local copy"}</button>
          </div>)}
        </div>
      )}

      <div className="eco-report-layout grid gap-5 xl:grid-cols-5">
        <section className="eco-surface p-5 xl:col-span-2">
          <h2 className="text-base font-semibold text-[#101C2C] mb-4">
            {t.reports.formTitle}
          </h2>

          {error && (
            <div role="alert" className="mb-3 rounded-md border border-red-700 bg-red-50 p-3 text-xs text-red-900">
              {error}
            </div>
          )}
          {successMsg && (
            <div role="status" className="mb-3 rounded-md border border-[#16B8B0] bg-[#DDF4F5] p-3 text-xs font-medium text-[#101C2C]">
              {successMsg}
            </div>
          )}

          {receipt && <section className="mb-4 rounded-lg border p-4 text-sm break-words" role="status">
            <strong>{kn?"ಉಲ್ಲೇಖ ಸಂಖ್ಯೆ":"Reference ID"} · {receipt.id}</strong>
            <p>{kn ? (receipt.delivery==="accepted"?"ಇಮೇಲ್ ಕಳುಹಿಸಲು ಸ್ವೀಕರಿಸಲಾಗಿದೆ. ಸರ್ಕಾರಿ ನೋಂದಣಿ ಖಚಿತವಾಗಿಲ್ಲ.":receipt.delivery==="unknown"?"ಇಮೇಲ್ ತಲುಪಿದೆಯೇ ತಿಳಿದಿಲ್ಲ. ಮತ್ತೆ ಕಳುಹಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.":"EcoGene ವರದಿ ಉಳಿಸಿದೆ. ಇಲಾಖೆಗೆ ಕಳುಹಿಸಲು ಇಮೇಲ್ ಆ್ಯಪ್ ತೆರೆದು ಕಳುಹಿಸಿ.") : receipt.delivery === "accepted" ? "Email accepted for delivery. Government registration is unconfirmed." :
              receipt.delivery === "unknown" ? "Delivery status unknown. Check before sending again." :
              "EcoGene saved your report. To email the department, open your email app and press Send."}</p>
            {receipt.delivery !== "accepted" && <details open={receipt.delivery !== "unknown"}>
              <summary>{kn?"ಇಲಾಖೆಯ ಇಮೇಲ್":"Department email"} · {receipt.department.email}</summary>
              <a className="eco-page-action" href={`mailto:${receipt.department.email}?subject=${encodeURIComponent(receipt.subject)}&body=${encodeURIComponent(receipt.body)}`}>{kn?"ಇಮೇಲ್ ಆ್ಯಪ್ ತೆರೆಯಿರಿ":"Open email app"}</a>
              <p className="whitespace-pre-wrap">{receipt.body}</p>
            </details>}
          </section>}
          <form onSubmit={handleSubmit} className="eco-report-form space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <label>{kn ? "ಜಿಲ್ಲೆ" : "District"}
                <select className="eco-select w-full" required value={district} onChange={e => {
                  setDistrict(e.target.value); setBlock(""); setService("");
                }}>
                  <option value="">{kn ? "ಜಿಲ್ಲೆ ಆರಿಸಿ" : "Choose district"}</option>
                  {Object.keys(blocks).sort().map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
              <label>{kn ? "ತಾಲ್ಲೂಕು / ಬ್ಲಾಕ್" : "Taluk / block"}
                <select className="eco-select w-full" required disabled={!district} value={block} onChange={e => setBlock(e.target.value)}>
                  <option value="">{kn ? "ತಾಲ್ಲೂಕು ಆರಿಸಿ" : "Choose taluk"}</option>
                  {blocks[district]?.map(name => <option key={name}>{name}</option>)}
                </select>
              </label>
            </div>
            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <div>
              <label htmlFor="rep-title" className="block text-xs font-semibold text-[#101C2C] mb-1">
                {t.reports.fieldTitle}
              </label>
              <input
                id="rep-title"
                type="text"
                required
                minLength={4}
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t.reports.fieldTitlePlaceholder}
                className="w-full rounded-md border border-[#C6D5E0] bg-white px-3 py-2 text-sm text-[#101C2C]"
              />
            </div>

            <div>
              <label htmlFor="rep-area" className="block text-xs font-semibold text-[#101C2C] mb-1">
                {t.reports.fieldArea}
              </label>
              <input
                id="rep-area"
                type="text"
                required
                minLength={3}
                maxLength={100}
                value={area}
                onChange={(e) => setArea(e.target.value)}
                placeholder={t.reports.fieldAreaPlaceholder}
                className="w-full rounded-md border border-[#C6D5E0] bg-white px-3 py-2 text-sm text-[#101C2C]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="rep-date" className="block text-xs font-semibold text-[#101C2C] mb-1">
                  {t.reports.fieldDate}
                </label>
                <input
                  id="rep-date"
                  type="date"
                  required
                  value={concernDate}
                  onChange={(e) => setConcernDate(e.target.value)}
                  className="w-full rounded-md border border-[#C6D5E0] bg-white px-3 py-2 text-sm text-[#101C2C]"
                />
              </div>

              <div>
                <label htmlFor="rep-cat" className="block text-xs font-semibold text-[#101C2C] mb-1">
                  {t.reports.fieldCategory}
                </label>
                <select
                  id="rep-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-md border border-[#C6D5E0] bg-white px-3 py-2 text-sm text-[#101C2C]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {t.reports.categories[c] || c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="rep-desc" className="block text-xs font-semibold text-[#101C2C] mb-1">
                {t.reports.fieldDescription}
              </label>
              <textarea
                id="rep-desc"
                required
                minLength={10}
                maxLength={2000}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.reports.fieldDescriptionPlaceholder}
                className="w-full rounded-md border border-[#C6D5E0] bg-white px-3 py-2 text-sm text-[#101C2C]"
              />
            </div>

            <div>
              <label htmlFor="rep-img" className="block text-xs font-semibold text-[#101C2C] mb-1">
                {t.reports.fieldImage}
              </label>
              <p id="rep-photo-guidance" className="mb-2 text-sm text-[#3D566B]">{kn ? "ಚಿತ್ರವನ್ನು ಸಲ್ಲಿಸಿದ ನಂತರ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ. ಚಿತ್ರದಿಂದ ನೀರಿನ ಗುಣಮಟ್ಟ ನಿರ್ಧರಿಸಲಾಗುವುದಿಲ್ಲ." : "A moderator reviews submitted photos. A photo cannot determine water quality. Leave out faces and private addresses."}</p>
              <input
                ref={imageInput}
                id="rep-img" aria-describedby="rep-photo-guidance"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#3D566B]"
              />
            </div>

            <section className="space-y-3 rounded-lg border border-[#cadbd5] p-4 text-sm">
              <label>{kn ? "ವಿಭಾಗಕ್ಕೆ ಇಮೇಲ್" : "Email a department"}
                <select className="eco-select w-full" value={service} onChange={e => setService(e.target.value)}>
                  <option value=""><Label>EcoGene only</Label></option>
                  <option value="rural"><Label>Rural drinking water or supply</Label></option>
                  <option value="pollution"><Label>Environmental pollution</Label></option>
                  {district === "Bengaluru Urban" && <option value="bwssb">{kn?"BWSSB ಸೇವಾ ವ್ಯಾಪ್ತಿ":"BWSSB service area"}</option>}
                </select>
              </label>
              {service ? <>
                <p>{kn?"ನಿಮ್ಮ ವಿವರಣೆಯನ್ನು ಕರಡಿಗೆ ಬಳಸಲಾಗುತ್ತದೆ. ವರದಿ ಉಳಿಸಿದಾಗ ಇಲಾಖೆಗೆ ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಮಾಹಿತಿ ಹೋಗುವುದಿಲ್ಲ. ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಸೇರಿಸಬೇಡಿ. ಫೋಟೋ EcoGene ಬಳಿಯೇ ಇರುತ್ತದೆ.":"Your description is copied into a standard draft. Saving a report does not notify a department. Leave out personal details. The photo stays with EcoGene."}</p>
                <Button type="button" className="h-auto w-full whitespace-normal py-3" disabled={drafting || submitting} onClick={prepareEmail}>
                  {kn ? (drafting?"ಸಿದ್ಧಪಡಿಸಲಾಗುತ್ತಿದೆ…":current?"ಕರಡು ನವೀಕರಿಸಿ":"ಇಮೇಲ್ ಕರಡು ಸಿದ್ಧಪಡಿಸಿ") : drafting ? "Preparing…" : current ? "Refresh draft" : "Prepare email draft"}
                </Button>
                {current && <div className="space-y-2 break-words">
                  <strong>{current.department.name}</strong>
                  <p>{current.department.email} · <a className="underline" href={current.department.source} target="_blank" rel="noreferrer"><Label>Published contact</Label></a></p>
                  {!current.ai && <p role="status"><Label>This draft uses your original description.</Label></p>}
                  <p className="font-semibold">{current.subject}</p>
                  <p className="whitespace-pre-wrap">{current.body}</p>
                  <p><Label>Check the recipient and facts. Edit the fields above to revise the draft.</Label></p>
                  {current.token ? <Button type="submit" className="h-auto w-full whitespace-normal py-3" value="send" disabled={submitting}>{kn?"ಸಲ್ಲಿಸಿ ಮತ್ತು ಇಲಾಖೆಗೆ ಇಮೇಲ್ ಕಳುಹಿಸಿ":"Submit and email department"}</Button> :
                    <p>{kn?"ಕೆಳಗೆ ವರದಿ ಸಲ್ಲಿಸಿ. ನಂತರ ನಿಮ್ಮ ಇಮೇಲ್ ಆ್ಯಪ್ ಮೂಲಕ ಪತ್ರ ಕಳುಹಿಸಿ.":"Submit below, then send the prepared letter from your email app."}</p>}
                </div>}
              </> : <p>{kn?"ಇತರ ಸ್ಥಳೀಯ ಸೇವೆಗಳಿಗೆ":"For other local services, use"} <a className="underline" href="https://ipgrs.karnataka.gov.in/" target="_blank" rel="noreferrer">{kn?"ಕರ್ನಾಟಕ ಜನಸ್ಪಂದನ":"Karnataka Janaspandana"}</a>{kn?" ಬಳಸಿ.":"."}</p>}
            </section>
            <Button
              type="submit"
              disabled={submitting || drafting}
              className="eco-report-submit w-full"
            >
              {submitting ? t.reports.submittingBtn : service ? "Submit to EcoGene only" : t.reports.submitBtn}
            </Button>
          </form>
        </section>

        <section className="eco-surface p-5 xl:col-span-3">
          <h2 className="text-base font-semibold text-[#101C2C] mb-4">
            {kn ? "ಸಾರ್ವಜನಿಕ ವರದಿಗಳು" : "Public reports"}{reports.length > 0 && " (" + reports.length + ")"}
          </h2>
        <Link
          href="/brief"
          className="eco-page-action"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <Label>Export Situation Brief (PDF)</Label>
        </Link>

          {loading ? (
            <div className="eco-loading" role="status"><p>{lang === "kn" ? "ವರದಿಗಳನ್ನು ಪಡೆಯಲಾಗುತ್ತಿದೆ…" : "Loading community reports…"}</p><span aria-hidden="true" /></div>
          ) : listFailed ? (
            <div className="eco-feedback" role="alert">
              {kn?"ಸಾರ್ವಜನಿಕ ವರದಿಗಳನ್ನು ಪಡೆಯಲಾಗಲಿಲ್ಲ.":"Published reports could not be loaded."}{" "}
              <button type="button" className="eco-page-action" onClick={loadReports}>{kn?"ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ":"Retry"}</button>
            </div>
          ) : reports.length === 0 ? (
            <p className="eco-feedback" role="status">{(lang === "kn" ? "ವರದಿಗಳು ಪರಿಶೀಲನೆಗಾಗಿ ಖಾಸಗಿಯಾಗಿ ಉಳಿಯುತ್ತವೆ. ಇಲ್ಲಿ ವರದಿಗಳ ಸಾರಾಂಶಗಳನ್ನು ಪ್ರಕಟಿಸುವ ಸೌಲಭ್ಯ ಸದ್ಯ ಲಭ್ಯವಿಲ್ಲ. ನಿಮ್ಮ ಖಾಸಗಿ ಕೋಡ್ ಬಳಸಿ ಮೇಲಿನ ವಿಭಾಗದಲ್ಲಿ ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ." : "Reports are submitted privately for review. Public summaries are currently disabled. Use your private tracking code above to check progress.")}</p>
          ) : (
            <ul className="space-y-4">
              {reports.map((rep) => (
                <li
                  key={rep.id}
                  className="rounded-md border border-[#D5E0E8] bg-[#F5F7FA] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#101C2C]">{rep.title}</h3>
                    <div className="flex items-center gap-1.5">
                      {rep.language_code && (
                        <span className="rounded border border-[#52718A]/40 bg-white px-1.5 py-0.5 text-[10px] font-mono uppercase text-[#3D566B]">
                          {rep.language_code}
                        </span>
                      )}
                      <ReportStatusBadge status={rep.status} />
                    </div>
                  </div>
                  <div className="mt-1 text-xs text-[#3D566B]">
                    {rep.area} · {t.reports.categories[rep.category] || rep.category} ·{" "}
                    {rep.concern_date}
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#101C2C]">
                    {rep.description}
                  </p>
                  {rep.review_notes && (
                    <div className="mt-2 rounded border border-[#16B8B0]/40 bg-[#DDF4F5]/60 px-2.5 py-1.5 text-xs text-[#101C2C]">
                      <strong>Moderator:</strong> {rep.review_notes}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
