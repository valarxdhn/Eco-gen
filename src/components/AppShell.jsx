"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, Database, Droplets, FlaskConical, LayoutGrid, Map, Menu, Waves, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

const navigation = [
  ["/", "My water", LayoutGrid],
  ["/research", "Data & Research", Database],
  ["/districts", "Districts", Map],
  ["/water-quality", "Water Quality", Droplets],
  ["/analytics", "Analytics", ChartNoAxesCombined],
  ["/groundwater", "Groundwater", Waves],
  ["/laboratories", "Laboratories", FlaskConical],
  ["/sources", "Data Sources", Database],
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const { lang, setLang } = useLanguage();
  const staff = ["/admin", "/lab-records", "/devices"].some(path => pathname.startsWith(path));
  const current = navigation.find(([href]) => pathname === href || (href !== "/" && pathname.startsWith(href + "/")));

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  return (
    <div className="eco-workspace min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">Skip to main content</a>
      <header className="eco-sidebar no-print">
        <div className="eco-sidebar-inner">
          <Link href="/" onClick={() => setOpen(false)} className="eco-brand">
            <Image src="/images/ecogene-mark.svg" alt="" width={36} height={36} className="eco-logo" />
            <span>EcoGene</span>
          </Link>
          <button ref={toggle} type="button" aria-expanded={open} aria-controls="site-navigation" aria-label="Toggle navigation"
            onClick={() => setOpen(value => !value)} className="eco-menu-toggle">
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
          <nav id="site-navigation" aria-label="Main navigation" onKeyDown={event => {
            if (event.key === "Escape" && open) {
              setOpen(false);
              toggle.current?.focus();
            }
          }} className="eco-navigation" data-open={open}>
            {navigation.map(([href, label, Icon]) => {
              const active = current?.[0] === href;
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
                className="eco-nav-link"><Icon aria-hidden="true" size={17} strokeWidth={1.75} />{lang === "kn" ? ({"My water":"ನನ್ನ ನೀರು","Data & Research":"ದತ್ತಾಂಶ ಮತ್ತು ಸಂಶೋಧನೆ","Districts":"ಜಿಲ್ಲೆಗಳು","Water Quality":"ನೀರಿನ ಗುಣಮಟ್ಟ","Analytics":"ವಿಶ್ಲೇಷಣೆ","Groundwater":"ಅಂತರ್ಜಲ","Laboratories":"ಪ್ರಯೋಗಾಲಯಗಳು","Data Sources":"ಮಾಹಿತಿ ಮೂಲಗಳು"}[label] || label) : label}</Link>;
            })}
            <Link href="/ai" aria-current={pathname === "/ai" ? "page" : undefined} className="eco-ai-brand" onClick={() => setOpen(false)}><Image src="/images/ecogene-ai-mark.svg" alt="" width={24} height={24} className="eco-logo" /> EcoGene AI</Link>
          </nav>
        </div>
      </header>
      <div className="eco-content">
      <div className="eco-topbar no-print"><div className="eco-frame">
        <span>{current?.[1] ?? (pathname === "/ai" ? "EcoGene AI" : staff ? "Staff tools" : "EcoGene")}</span>
        <div className="eco-topbar-tools"><span className="eco-scope"><Map aria-hidden="true" size={14} /> Karnataka</span>
      <div className="eco-language" role="group" aria-label="Language selection">
        {SUPPORTED_LANGUAGES.filter(item => staff || item.code !== "hi").map(item => <button key={item.code} type="button" aria-pressed={lang === item.code}
          onClick={() => setLang(item.code)} className="eco-language-option">{item.label}</button>)}
      </div>
      </div></div></div>
      <main id="main-content" tabIndex={-1} className="eco-frame eco-main">{children}</main>
      <footer className="eco-frame eco-footer no-print">
        <span className="eco-footer-brand"><Image src="/images/ecogene-mark.svg" alt="" width={24} height={24} className="eco-logo" /> EcoGene</span><Link href="/sources">Data sources and coverage</Link>
      </footer>
      </div>
    </div>
  );
}
