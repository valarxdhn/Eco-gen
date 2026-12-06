"use client";

import { Info } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

export function DisclaimerBanner({ compact = false }) {
  const { t } = useLanguage();
  return (
    <div
      role="note"
      className={`flex items-start gap-2.5 rounded-lg border border-[#52718A]/30 bg-[#DDF4F5]/60 text-[#101C2C] ${
        compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm"
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0E7C76]" aria-hidden="true" />
      <p className="leading-relaxed">
        <strong>{t.disclaimer.title}</strong> {t.disclaimer.body}
      </p>
    </div>
  );
}
