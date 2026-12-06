"use client";

import { DisclaimerBanner } from "@/components/DisclaimerBanner";
import { useLanguage } from "@/context/LanguageContext";

export function EducationClient() {
  const { t } = useLanguage();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#101C2C]">
          {t.education.title}
        </h1>
        <p className="mt-1 text-sm text-[#3D566B]">{t.education.subtitle}</p>
      </div>

      <DisclaimerBanner />

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-2">
          <h2 className="text-base font-bold text-[#101C2C]">
            {t.education.turbidityTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.turbidityBody}
          </p>
        </section>

        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-2">
          <h2 className="text-base font-bold text-[#101C2C]">
            {t.education.tdsTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.tdsBody}
          </p>
        </section>

        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-2">
          <h2 className="text-base font-bold text-[#101C2C]">
            {t.education.communityTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.communityBody}
          </p>
        </section>

        <section className="rounded-lg border border-[#D5E0E8] bg-white p-5 shadow-xs space-y-2">
          <h2 className="text-base font-bold text-[#101C2C]">
            {t.education.sensorVsLabTitle}
          </h2>
          <p className="text-sm leading-relaxed text-[#3D566B]">
            {t.education.sensorVsLabBody}
          </p>
        </section>
      </div>

      <section className="rounded-lg border border-[#101C2C] bg-white p-6 shadow-xs space-y-3">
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
