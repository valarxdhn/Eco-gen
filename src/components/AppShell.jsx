"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BookOpen,
  Cpu,
  FlaskConical,
  LayoutDashboard,
  MapPin,
  Menu,
  MessageSquareWarning,
  ShieldCheck,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { SUPPORTED_LANGUAGES } from "@/lib/i18n";

export function AppShell({ children }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { lang, setLang, t } = useLanguage();
  const appDataMode = String(process.env.NEXT_PUBLIC_APP_DATA_MODE || "live")
    .trim()
    .toLowerCase();
  const isDemoMode =
    process.env.NODE_ENV !== "production" && appDataMode === "demo";

  useEffect(() => {
    if (typeof window !== "undefined" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const navItems = [
    { href: "/", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/monitoring", label: t.nav.monitoring, icon: Activity },
    { href: "/analytics", label: t.nav.analytics, icon: BarChart3 },
    { href: "/map", label: t.nav.map, icon: MapPin },
    { href: "/alerts", label: t.nav.alerts, icon: AlertTriangle },
    { href: "/reports", label: t.nav.reports, icon: MessageSquareWarning },
    { href: "/lab-records", label: t.nav.labRecords, icon: FlaskConical },
    { href: "/wqmis", label: t.nav.wqmis, icon: BarChart3 },
    { href: "/devices", label: t.nav.devices, icon: Cpu },
    { href: "/brief", label: "Situation brief", icon: Activity },
    { href: "/education", label: t.nav.education, icon: BookOpen },
    { href: "/admin", label: t.nav.admin, icon: ShieldCheck },
  ];

  const langSwitcher = (
    <div
      role="group"
      aria-label="Language selection"
      className="inline-flex rounded-md border border-[#52718A] bg-[#101C2C] overflow-hidden"
    >
      {SUPPORTED_LANGUAGES.map((item) => (
        <button
          key={item.code}
          type="button"
          onClick={() => setLang(item.code)}
          aria-pressed={lang === item.code}
          className={`px-2 py-1 text-xs font-semibold ${
            lang === item.code
              ? "bg-[#16B8B0] text-[#101C2C]"
              : "text-[#F5F7FA] hover:bg-[#52718A]/30"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F5F7FA] text-[#101C2C]">
      {/* Mobile Header */}
      <header className="no-print flex items-center justify-between gap-2 border-b border-[#52718A]/30 bg-[#101C2C] px-4 py-3 text-[#F5F7FA] lg:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <span className="inline-block h-3 w-3 rounded-sm bg-[#16B8B0]" aria-hidden="true" />
          <span>EcoGene Watch</span>
        </Link>
        <div className="flex items-center gap-2">
          {isDemoMode && (
            <span className="rounded-md border border-amber-400 bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-950">
              DEMO MODE
            </span>
          )}
          {langSwitcher}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="rounded-md border border-[#52718A] p-1.5 text-[#F5F7FA]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`no-print ${
          mobileOpen ? "block" : "hidden"
        } w-full shrink-0 border-b border-[#52718A]/30 bg-[#101C2C] text-[#F5F7FA] lg:block lg:w-64 lg:border-b-0 lg:border-r`}
      >
        <div className="hidden space-y-3 border-b border-[#52718A]/30 px-5 py-4 lg:block">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-3.5 w-3.5 rounded-sm bg-[#16B8B0]" aria-hidden="true" />
            <div>
              <div className="text-base font-bold tracking-tight text-[#F5F7FA]">
                EcoGene Watch
              </div>
              <div className="text-[11px] font-medium text-[#DDF4F5]/80">
                {t.brandSubtitle}
              </div>
            </div>
          </div>
          <div>{langSwitcher}</div>
          {isDemoMode && (
            <div className="rounded-md border border-amber-400 bg-amber-100 px-3 py-2 text-xs font-bold text-amber-950">
              DEMO MODE — SIMULATED DATA
            </div>
          )}
        </div>

        <nav aria-label="Main navigation" className="space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium ${
                  active
                    ? "bg-[#16B8B0] text-[#101C2C] font-semibold"
                    : "text-[#F5F7FA]/90 hover:bg-[#52718A]/25"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="m-3 rounded-md border border-[#52718A]/40 bg-[#101C2C] p-3 text-xs text-[#DDF4F5]">
          <div className="font-semibold text-[#16B8B0]">{t.provenance.title}</div>
          <p className="mt-1 leading-relaxed text-[#DDF4F5]/85">
            {t.provenance.body}
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
        <footer className="no-print border-t border-[#D5E0E8] bg-white px-6 py-3 text-xs text-[#3D566B]">
          EcoGene Watch — Preliminary Turbidity (NTU) &amp; TDS (ppm) Community
          Monitoring Platform. Not a substitute for certified laboratory analysis.
        </footer>
      </div>
    </div>
  );
}
