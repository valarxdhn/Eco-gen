"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, MessageSquare, ChartNoAxesCombined, Database, Droplets, FlaskConical, LayoutGrid, Map, Menu, Waves, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

const navigation = [
  ["/","Check water",LayoutGrid,"ನೀರಿನ ಮಾಹಿತಿ"],
  ["/water-quality","Water quality",Droplets,"ನೀರಿನ ಗುಣಮಟ್ಟ"],
  ["/groundwater","Groundwater",Waves,"ಅಂತರ್ಜಲ"],
  ["/alerts","Alerts",Bell,"ಎಚ್ಚರಿಕೆಗಳು"],
  ["/reports","Report a problem",MessageSquare,"ಸಮಸ್ಯೆ ತಿಳಿಸಿ"],
  ["/laboratories","Find a lab",FlaskConical,"ಪ್ರಯೋಗಾಲಯ ಹುಡುಕಿ"],
  ["/map","Water map",Map,"ನೀರಿನ ನಕ್ಷೆ"],
  ["/research","Research",Database,"ಸಂಶೋಧನೆ"],
  ["/districts","Districts",Map,"ಜಿಲ್ಲೆಗಳು"],
  ["/analytics","Analytics",ChartNoAxesCombined,"ವಿಶ್ಲೇಷಣೆ"],
  ["/sources","Data sources",Database,"ಮಾಹಿತಿ ಮೂಲಗಳು"],
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);
  const { lang, setLang } = useLanguage();
  const kn=lang==="kn";
  const navLinks=rows=>rows.map(([href,label,Icon,kannada])=>
    <Link key={href} href={href} aria-current={pathname===href?"page":undefined}
      onClick={()=>setOpen(false)} className="eco-nav-link">
      <Icon aria-hidden="true" size={17} strokeWidth={1.75}/>{kn?kannada:label}
    </Link>);
  const staff = ["/admin", "/lab-records", "/devices"].some(path => pathname.startsWith(path));
  const current = navigation.find(([href]) => pathname === href || (href !== "/" && pathname.startsWith(href + "/")));

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  return (
    <div className="eco-workspace min-h-screen">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">{kn?"ಮುಖ್ಯ ವಿಷಯಕ್ಕೆ ಹೋಗಿ":"Skip to main content"}</a>
      <header className="eco-sidebar no-print">
        <div className="eco-sidebar-inner" onKeyDown={event => {
            if (event.key === "Escape" && open) {
              setOpen(false);
              toggle.current?.focus();
            }
          }}>
          <Link href="/" onClick={() => setOpen(false)} className="eco-brand">
            <Image src="/images/ecogene-mark.svg" alt="" width={36} height={36} className="eco-logo" />
            <span>EcoGene</span>
          </Link>
          <button ref={toggle} type="button" aria-expanded={open} aria-controls="site-navigation" aria-label={kn?"ಮೆನು ತೆರೆಯಿರಿ ಅಥವಾ ಮುಚ್ಚಿರಿ":"Toggle navigation"}
            onClick={() => setOpen(value => !value)} className="eco-menu-toggle">
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
          <nav id="site-navigation" aria-label={kn?"ಮುಖ್ಯ ಮೆನು":"Main navigation"} className="eco-navigation" data-open={open}>
            {navLinks(navigation.slice(0,7))}
            <details open={navigation.slice(7).some(([href])=>href===pathname)}>
              <summary className="cursor-pointer px-4 py-3 font-semibold">{kn?"ಹೆಚ್ಚಿನ ಮಾಹಿತಿ":"Explore data"}</summary>
              {navLinks(navigation.slice(7))}
            </details>
            <Link href="/ai" aria-current={pathname === "/ai" ? "page" : undefined} className="eco-ai-brand" onClick={() => setOpen(false)}><Image src="/images/ecogene-ai-mark.svg" alt="" width={24} height={24} className="eco-logo" /> EcoGene AI</Link>
          </nav>
        </div>
      </header>
      <div className="eco-content">
      <div className="eco-topbar no-print"><div className="eco-frame">
        <span>{current?.[kn?3:1] ?? (pathname === "/ai" ? "EcoGene AI" : staff ? (kn?"ಸಿಬ್ಬಂದಿ ಸಾಧನಗಳು":"Staff tools") : "EcoGene")}</span>
        <div className="eco-topbar-tools"><span className="eco-scope"><Map aria-hidden="true" size={14} /> {kn?"ಕರ್ನಾಟಕ":"Karnataka"}</span>
      <div className="eco-language" role="group" aria-label={kn?"ಭಾಷೆ ಆಯ್ಕೆ":"Language selection"}>
        {SUPPORTED_LANGUAGES.filter(item => staff || item.code !== "hi").map(item => <button lang={item.code} key={item.code} type="button" aria-pressed={lang === item.code}
          onClick={() => setLang(item.code)} className="eco-language-option">{item.label}</button>)}
      </div>
      </div></div></div>
      <main id="main-content" tabIndex={-1} className="eco-frame eco-main">{children}</main>
      <footer className="eco-frame eco-footer no-print">
        <span className="eco-footer-brand"><Image src="/images/ecogene-mark.svg" alt="" width={24} height={24} className="eco-logo" /> EcoGene</span><Link href="/sources">Data sources and coverage</Link>
        <Link href="/admin" className="py-3">{kn?"ನಿರ್ವಾಹಕರ ವಿಭಾಗ":"Admin"}</Link>
      </footer>
      </div>
    </div>
  );
}
