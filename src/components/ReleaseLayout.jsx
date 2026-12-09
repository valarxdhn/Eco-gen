import Link from "next/link";

const date = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "UTC" });
const count = new Intl.NumberFormat("en-IN");
export const displayCount = value => value == null ? "Unavailable" : count.format(value);
export const displayDay = value => value && Number.isFinite(Date.parse(value)) ? date.format(new Date(value)) : "Date unavailable";
export const panel = "rounded-xl border border-emerald-950/15 bg-white p-5 sm:p-6";

export function ReleaseHeader({ title, children }) {
  return <header className="mb-7 max-w-3xl">
    <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
    {children && <div className="mt-3 leading-relaxed text-[#435a4e]">{children}</div>}
  </header>;
}

export function SourceNote({ link, label, captured }) {
  return <p className="mt-3 text-sm text-[#435a4e]">
    {captured && <>Captured {displayDay(captured)} · </>}
    <a className="font-medium underline underline-offset-2" href={link}>{label}</a>
  </p>;
}

export function SectionLink({ href, children }) {
  return <Link className="font-semibold text-[#185943] underline underline-offset-4" href={href}>{children}</Link>;
}
