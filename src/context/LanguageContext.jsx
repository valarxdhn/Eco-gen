"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { TRANSLATIONS } from "@/lib/i18n";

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
        if (saved && TRANSLATIONS[saved]) {
          setLangState(saved);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const setLang = useCallback((nextLang) => {
    if (!TRANSLATIONS[nextLang]) return;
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
