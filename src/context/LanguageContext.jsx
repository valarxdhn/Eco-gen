"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from "@/lib/i18n";

const supported = new Set(SUPPORTED_LANGUAGES.map(item => item.code));
const STORAGE_KEY = "ecogene_lang";
const LanguageContext = createContext({
  lang: "en",
  setLang: () => {},
  t: TRANSLATIONS.en,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    const id = setTimeout(() => {
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (supported.has(saved)) {
          setLangState(saved);
        } else if (saved) {
          localStorage.removeItem(STORAGE_KEY);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const setLang = useCallback((nextLang) => {
    if (!supported.has(nextLang)) return;
    setLangState(nextLang);
    try {
      localStorage.setItem(STORAGE_KEY, nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function Label({children}) {
  const {t} = useLanguage();
  if (typeof children !== "string") return children;
  return Object.hasOwn(t.labels || {}, children) ? t.labels[children] : children;
}

export function LocalDay({value}) {
  const {lang}=useLanguage();
  if (!value || !Number.isFinite(Date.parse(value))) return lang==="kn"?"ದಿನಾಂಕ ಲಭ್ಯವಿಲ್ಲ":"Date unavailable";
  return new Intl.DateTimeFormat(lang==="kn"?"kn-IN":"en-IN",{dateStyle:"long",timeZone:"UTC"}).format(new Date(value));
}
