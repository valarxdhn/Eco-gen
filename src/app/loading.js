"use client";

import { useLanguage } from "@/context/LanguageContext";

export default function Loading() {
  const {lang}=useLanguage();
  return <div role="status" className="eco-loading">
    <p>{lang==="kn"?"ಮಾಹಿತಿ ಪಡೆಯಲಾಗುತ್ತಿದೆ…":"Loading page…"}</p>
    <span aria-hidden="true"/>
  </div>;
}
