"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Droplets, Menu, X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

const navigation = [
  ["/", "Overview"],
  ["/districts", "Districts"],
  ["/water-quality", "Water Quality"],
  ["/analytics", "Analytics"],
  ["/groundwater", "Groundwater"],
  ["/laboratories", "Laboratories"],
  ["/sources", "Data Sources"],
];

export function AppShell({ children }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { lang, setLang } = useLanguage();
  const staff = ["/admin", "/lab-records", "/devices"].some(path => pathname.startsWith(path));

  useEffect(() => {
    navigator.serviceWorker?.register("/sw.js").catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#f4f7f3] text-[#142c23]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:p-3">Skip to main content</a>
      <header className="no-print border-b border-emerald-950/15 bg-[#12392e] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 px-4 sm:px-8">
          <Link href="/" onClick={() => setOpen(false)} className="inline-flex min-h-16 items-center gap-2 font-semibold">
            <Droplets aria-hidden="true" size={21} />
            EcoGene Watch
          </Link>
          <button type="button" aria-expanded={open} aria-controls="site-navigation" aria-label="Toggle navigation"
            onClick={() => setOpen(value => !value)} className="rounded border border-white/50 p-2 xl:hidden">
            {open ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
          </button>
          <nav id="site-navigation" aria-label="Main navigation" onKeyDown={event => {
            if (event.key === "Escape" && open) {
              setOpen(false);
              document.querySelector('[aria-controls="site-navigation"]')?.focus();
            }
          }} className={`${open ? "flex" : "hidden"} w-full flex-col gap-1 pb-4 xl:flex xl:w-auto xl:flex-row xl:items-center xl:pb-0`}>
            {navigation.map(([href, label]) => {
              const active = href === "/" ? pathname === href : pathname === href || pathname.startsWith(href + "/");
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} onClick={() => setOpen(false)}
                className={`rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-white text-[#12392e]" : "hover:bg-white/15"}`}>{label}</Link>;
            })}
            <Link href="/admin" onClick={() => setOpen(false)} className="mt-2 border-t border-white/30 px-3 py-2 text-sm xl:mt-0 xl:ml-2 xl:border-t-0 xl:border-l">Staff access</Link>
          </nav>
        </div>
      </header>
      {staff && <div className="mx-auto flex max-w-7xl justify-end gap-2 px-4 pt-4 sm:px-8" role="group" aria-label="Language selection">
        {SUPPORTED_LANGUAGES.map(item => <button key={item.code} type="button" aria-pressed={lang === item.code}
          onClick={() => setLang(item.code)} className="rounded border border-emerald-950/25 px-2 py-1 text-sm aria-pressed:bg-emerald-950 aria-pressed:text-white">{item.label}</button>)}
      </div>}
      <main id="main-content" tabIndex={-1} className="mx-auto min-w-0 max-w-7xl px-4 py-8 sm:px-8 sm:py-12">{children}</main>
      <footer className="no-print mx-auto max-w-7xl border-t border-emerald-950/15 px-4 py-6 text-sm text-[#435a4e] sm:px-8">
        EcoGene Watch · Karnataka
      </footer>
    </div>
  );
}
