import {Label,LocalDay} from "@/context/LanguageContext";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "UTC" });
const count = new Intl.NumberFormat("en-IN");
export const displayCount = value => value == null ? "Unavailable" : count.format(value);
export const displayDay = value => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : "Date unavailable";
export const panel = "eco-surface p-5 sm:p-6";

export function ReleaseHeader({ title, icon: Icon, action, children }) {
  return <header className="eco-page-header">
    <div>
      {Icon && <span className="eco-metric-icon mb-3"><Icon aria-hidden="true" size={20} strokeWidth={1.75} /></span>}
      <h1 className="eco-page-title"><Label>{title}</Label></h1>
      {children && <div className="eco-page-description">{children}</div>}
    </div>
    {action && <Link href={action.href} className="eco-page-action"><Label>{action.label}</Label><ArrowRight aria-hidden="true" size={16} /></Link>}
  </header>;
}

export function SourceNote({ link, label, captured }) {
  return <p className="eco-source-note">
    <a href={link}><Label>{label}</Label><ArrowUpRight aria-hidden="true" size={14} /></a>
    {captured && <span><Label>Captured</Label> <LocalDay value={captured}/></span>}
  </p>;
}

export function SectionLink({ href, children }) {
  return <Link className="font-semibold text-[#185943] underline underline-offset-4" href={href}>{children}</Link>;
}
