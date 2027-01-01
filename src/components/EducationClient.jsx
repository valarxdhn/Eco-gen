"use client";

import { BookOpen } from "lucide-react";
import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { panel, ReleaseHeader } from "@/components/ReleaseLayout";
import { useLanguage } from "@/context/LanguageContext";

export function EducationClient() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      <ReleaseHeader title={t.education.title} icon={BookOpen}><p>{t.education.subtitle}</p></ReleaseHeader>

      <DisclaimerBanner />

      <div className="grid gap-2">
        <details className="eco-surface px-4 home-area-fields">
          <summary>
            {t.education.turbidityTitle}
          </summary>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.turbidityBody}
          </p>
        </details>

        <details className="eco-surface px-4 home-area-fields">
          <summary>
            {t.education.tdsTitle}
          </summary>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.tdsBody}
          </p>
        </details>

        <details className="eco-surface px-4 home-area-fields">
          <summary>
            {t.education.communityTitle}
          </summary>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.communityBody}
          </p>
        </details>

        <details className="eco-surface px-4 home-area-fields">
          <summary>
            {t.education.sensorVsLabTitle}
          </summary>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.sensorVsLabBody}
          </p>
        </details>
      </div>

      <section className={`${panel} space-y-3`}>
        <h2 className="text-lg font-bold text-[#101C2C]">
          {t.education.limitsTitle}
        </h2>
        <p className="text-sm leading-relaxed text-[#3D566B]">
          {t.education.limitsLead}
        </p>
        <ul className="list-disc pl-5 text-sm text-[#101C2C] space-y-1.5">
          {t.education.limitsList.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
