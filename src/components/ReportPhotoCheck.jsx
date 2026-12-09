"use client";
import { useEffect, useRef, useState } from "react";

export function ReportPhotoCheck({ file, category, description, language }) {
  const preview = useRef(null);
  const [assessment, setAssessment] = useState(null);
  const kn = language === "kn";
  useEffect(() => {
    const url = URL.createObjectURL(file);
    preview.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const ready = description.trim().length >= 10;
  useEffect(() => {
    if (!ready) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const data = new FormData();
      data.append("image", file);
      data.append("category", category);
      data.append("description", description);
      data.append("language", language);
      try {
        const res = await fetch("/api/reports/photo-check", {
          method: "POST",
          body: data,
          signal: controller.signal,
        });
        if (!res.ok) throw Error();
        const result = await res.json();
        if (!controller.signal.aborted)
          setAssessment({ file, category, description, language, result });
      } catch {
        if (!controller.signal.aborted)
          setAssessment({
            file,
            category,
            description,
            language,
            result: null,
          });
      }
    }, 900);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [file, category, description, language, ready]);
  const current =
    assessment?.file === file &&
    assessment.category === category &&
    assessment.description === description &&
    assessment.language === language
      ? assessment
      : null;
  const labels = kn
    ? {
        relevant: "ಸಂಬಂಧಿತ",
        uncertain: "ಅನಿಶ್ಚಿತ",
        unrelated: "ಸಂಬಂಧವಿಲ್ಲದಿರಬಹುದು",
      }
    : {
        relevant: "Relevant",
        uncertain: "Uncertain",
        unrelated: "Possibly unrelated",
      };
  const icons = {
    relevant: "\u{1f7e2}",
    uncertain: "\u{1f7e1}",
    unrelated: "\u{1f534}",
  };
  return (
    <figure className="mt-3 space-y-2 rounded-lg border border-[#c2d4ca] p-3">
      {/* The local file preview is revoked on replacement or unmount. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={preview}
        alt={kn ? "ಆಯ್ದ ವರದಿ ಫೋಟೋ" : "Selected report photograph"}
        className="max-h-52 max-w-full rounded object-contain"
      />
      <figcaption aria-live="polite" className="space-y-1 text-sm">
        {current?.result ? (
          <>
            <strong>
              <span aria-hidden="true">{icons[current.result.status]} </span>
              {labels[current.result.status]}
            </strong>
            <p>{current.result.reason}</p>
            <p>{current.result.observations}</p>
          </>
        ) : (
          <p>
            {!ready
              ? kn
                ? "ಪರಿಶೀಲನೆಗಾಗಿ ವಿವರಣೆ ಸೇರಿಸಿ."
                : "Add a description for the photo check."
              : current
                ? kn
                  ? "ಫೋಟೋ ಪರಿಶೀಲನೆ ಲಭ್ಯವಿಲ್ಲ. ವರದಿ ಸಲ್ಲಿಸಬಹುದು."
                  : "Photo check unavailable. You can still submit your report."
                : kn
                  ? "ಫೋಟೋ ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ…"
                  : "Checking photo relevance…"}
          </p>
        )}
      </figcaption>
    </figure>
  );
}
