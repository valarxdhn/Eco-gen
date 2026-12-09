"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ReportPhotoCheck } from "./ReportPhotoCheck";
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
    // Ignore storage errors
  }
}

export function ReportsClient() {
  const { lang, t } = useLanguage();
  const [reports, setReports] = useState([]);
  const [offlineQueue, setOfflineQueue] = useState([]);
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
  const [website, setWebsite] = useState("");

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/reports");
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Failed to load community reports.");
      setReports(json.reports || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const syncOfflineReports = useCallback(async () => {
    const queued = readOfflineQueue();
    if (queued.length === 0) return;

    const remaining = [];
    const receipts = [];
    for (const item of queued) {
      try {
        const res = await fetch("/api/reports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item),
        });
        if (res.ok) {
          receipts.push((await res.json()).report.id);
        } else {
          remaining.push(item);
        }
      } catch {
        remaining.push(item);
      }
    }
    writeOfflineQueue(remaining);
    setOfflineQueue(remaining);
    if (receipts.length) {
      setSuccessMsg(`ID · ${receipts.join(", ")}`);
      loadReports();
    }
  }, [loadReports]);

  useEffect(() => {
    const id = setTimeout(() => {
      setOfflineQueue(readOfflineQueue());
      loadReports();
      if (typeof navigator !== "undefined" && navigator.onLine) {
        syncOfflineReports();
      }
    }, 0);

    const onOnline = () => {
      syncOfflineReports();
    };
    window.addEventListener("online", onOnline);
    return () => {
      clearTimeout(id);
      window.removeEventListener("online", onOnline);
    };
  }, [loadReports, syncOfflineReports]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    const jsonPayload = {
      submission_id: crypto.randomUUID(),
      title,
      area,
      concern_date: concernDate,
      category,
      description,
      language_code: lang,
      website,
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      if (imageFile) { setError(lang === "kn" ? "ಫೋಟೋ ಕಳುಹಿಸಲು ಇಂಟರ್ನೆಟ್ ಅಗತ್ಯ." : "Reconnect to submit your photograph."); setSubmitting(false); return; }
      const nextQueue = [...readOfflineQueue(), jsonPayload];
      writeOfflineQueue(nextQueue);
      setOfflineQueue(nextQueue);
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
      formData.append("concern_date", concernDate);
      formData.append("category", category);
      formData.append("description", description);
      formData.append("language_code", lang);
      formData.append("website", website);
      if (imageFile) {
        formData.append("image", imageFile);
      }

      const res = await fetch("/api/reports", { method: "POST", body: formData });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Failed to submit report.");
      }

      setTitle("");
      setArea("");
      setDescription("");
      setImageFile(null);
      if (imageInput.current) imageInput.current.value = "";
      setSuccessMsg(t.reports.successOnline + " · ID " + json.report.id);
      await loadReports();
    } catch (err) {
      // Network failure fallback -> queue offline
      if (err instanceof TypeError && !imageFile) {
        const nextQueue = [...readOfflineQueue(), jsonPayload];
        writeOfflineQueue(nextQueue);
        setOfflineQueue(nextQueue);
        setSuccessMsg(t.reports.savedOffline);
      } else {
        setError(err.message);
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

        <Link
          href="/brief"
          className="eco-page-action"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Export Situation Brief (PDF)
        </Link>
      </div>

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
            onClick={syncOfflineReports}
            className="border-amber-700 text-xs text-amber-900"
          >
            {t.reports.syncNow}
          </Button>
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

          <form onSubmit={handleSubmit} className="eco-report-form space-y-4">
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
                maxLength={160}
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
              <p id="rep-photo-guidance" className="mb-2 text-sm text-[#3D566B]">{lang === "kn" ? "ಫೋಟೋ ಆಯ್ಕೆ ಮಾಡಿದಾಗ ಅದನ್ನು ಮತ್ತು ವರದಿ ವಿವರಣೆಯನ್ನು AI ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ. ಫೋಟೋದಿಂದ ರಾಸಾಯನಿಕ ಮಾಲಿನ್ಯವನ್ನು ದೃಢಪಡಿಸಲು ಸಾಧ್ಯವಿಲ್ಲ." : "Choosing a photo sends it and your report details for an AI relevance check. A photo cannot establish chemical contamination."}</p>
              <input
                ref={imageInput}
                id="rep-img" aria-describedby="rep-photo-guidance"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-[#3D566B]"
              />
              {imageFile && <ReportPhotoCheck file={imageFile} category={category} description={description} language={lang} />}
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="eco-report-submit w-full"
            >
              {submitting ? t.reports.submittingBtn : t.reports.submitBtn}
            </Button>
          </form>
        </section>

        <section className="eco-surface p-5 xl:col-span-3">
          <h2 className="text-base font-semibold text-[#101C2C] mb-4">
            {t.reports.listTitle} ({reports.length})
          </h2>

          {loading ? (
            <div className="eco-loading" role="status"><p>{lang === "kn" ? "ವರದಿಗಳನ್ನು ಪಡೆಯಲಾಗುತ್ತಿದೆ…" : "Loading community reports…"}</p><span aria-hidden="true" /></div>
          ) : reports.length === 0 ? (
            <p className="eco-feedback" role={error ? "alert" : undefined}>{error || (lang === "kn" ? "ಅನುಮೋದಿತ ವರದಿಗಳ ಸಾರಾಂಶಗಳು ಇನ್ನೂ ಪ್ರಕಟವಾಗಿಲ್ಲ." : "No approved community report summaries are published yet.")}</p>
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
