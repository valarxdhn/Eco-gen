"use client";

import { Children, useEffect, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";

const sections = [
  ["overview", "Overview", "ಒಟ್ಟಾರೆ ಮಾಹಿತಿ"],
  ["datasets", "Datasets", "ದತ್ತಾಂಶ"],
  ["district-coverage", "Compare districts", "ಜಿಲ್ಲೆಗಳ ಹೋಲಿಕೆ"],
  ["downloads", "Downloads", "ಡೌನ್‌ಲೋಡ್‌ಗಳು"],
];

export function ResearchSections({ children }) {
  const kn = useLanguage().lang === "kn";
  const [active, setActive] = useState("overview");
  useEffect(() => {
    function navigate() {
      const hash = window.location.hash.slice(1);
      setActive(sections.some(([id]) => id === hash) ? hash : "overview");
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  return <>
    <div className="eco-switches" role="group" aria-label={kn ? "ಸಂಶೋಧನೆ" : "Research"}>
      {sections.map(([id, en, ka]) => <button key={id} type="button"
        aria-pressed={id === active} onClick={() => { setActive(id); window.location.hash = id; }}>
        {kn ? ka : en}
      </button>)}
    </div>
    {Children.toArray(children).map((child, i) =>
      <div key={sections[i][0]} hidden={active !== sections[i][0]}>{child}</div>)}
  </>;
}
