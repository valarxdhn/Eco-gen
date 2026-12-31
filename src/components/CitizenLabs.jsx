"use client";

import { useEffect, useState } from "react";
import { displayDay, panel } from "./ReleaseLayout";

async function request(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed.");
  return data;
}

function Readings({ row }) {
  return <div className="mt-3 border-t py-3">
    <strong>{row.lab} · {displayDay(row.tested)}</strong>
    {row.readings.map((r, i) => <p key={i}>{r.parameter} · {r.value} {r.unit}
      {r.reference && <small className="block">IS 10500 · {r.reference}</small>}</p>)}
  </div>;
}

export function CitizenLabs({ district, block, village, demo }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState("");
  const [busy, setBusy] = useState(false);
  const location = new URLSearchParams({ district, block, village }).toString();
  useEffect(() => {
    if (!village) return;
    const controller = new AbortController();
    request("/api/citizen-labs?" + location, {signal:controller.signal})
      .then(data => setRows(data.rows))
      .catch(err => { if (!controller.signal.aborted) setError(err.message); });
    return () => controller.abort();
  }, [location, village]);

  async function upload(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const body = new FormData(form);
    setBusy(true);
    setError("");
    setReceipt("");
    try {
      const data = await request("/api/citizen-labs", {method:"POST",body});
      setReceipt(data.id);
      form.reset();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <section className={panel}>
    <h2 className="eco-card-title">Community laboratory reports {demo && "· Demo"}</h2>
    {!village ? <p>Select a district, taluk and village to view or contribute a report.</p> : <>
      <p>Reviewed submissions for {village} · {block} · {district}. Results describe the sampled water only.</p>
      {rows?.length === 0 && <p>No approved community samples here yet.</p>}
      {rows?.map((row,i) => <Readings key={i} row={row} />)}
      <details className="mt-3">
        <summary className="cursor-pointer font-semibold">Upload a laboratory report</summary>
        <form className="mt-3 grid gap-3" onSubmit={upload}>
          {demo && <strong>Temporary demo. Use a fictional test document only. Anyone with demo access can review it.</strong>}
          <p>Remove personal details first. Keep the lab name, report number, test date, sample location and readings visible.</p>
          <input type="hidden" name="district" value={district} />
          <input type="hidden" name="block" value={block} />
          <input type="hidden" name="village" value={village} />
          <label>Laboratory name <input required name="lab" maxLength={160}/></label>
          <label>Report number <input required name="report_number" maxLength={160}/></label>
          <label>Test date <input required type="date" name="tested"/></label>
          <p>Copy one measured result exactly. A moderator will compare it with the document before publication.</p>
          <label>Parameter <input required name="parameter" maxLength={160}/></label>
          <label>Measured value <input required inputMode="decimal" name="value"/></label>
          <label>Unit <input required name="unit" maxLength={160}/></label>
          <label>PDF, JPEG or PNG · up to 3 MB<input className="block w-full" type="file" name="document" required accept="application/pdf,image/jpeg,image/png" /></label>
          <label><input type="checkbox" required name="consent" value="yes" /> I have permission to share this report for manual administrator review. Approved lab name, date, village and measurements may be published.</label>
          <button className="eco-page-action" disabled={busy}>{busy ? "Submitting." : "Submit for review"}</button>
        </form>
      </details>
      {receipt && <p role="status" className="break-all">Pending administrator review · {receipt}</p>}
      {error && <p role="alert">{error}</p>}
    </>}
  </section>;
}

export function ReviewLabs({ demo }) {
  const [rows,setRows] = useState(null);
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function load(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const credentials = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await request("/api/auth/session", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(credentials)});
      setRows((await request("/api/citizen-labs?review=")).rows);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function decide(id,status) {
    setBusy(true);
    setError("");
    try {
      await request("/api/citizen-labs", {method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,status})});
      setRows(old => old.filter(r => r.id !== id));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <section className={panel}>
    <h1 className="eco-page-title">Citizen lab review</h1>
    <form onSubmit={load} className="grid gap-3">
      {demo ? <><p>Demo documents only</p><input type="hidden" name="password" value="demo" /></> :
        <><label>Administrator email<input name="email" type="email" autoComplete="username" required className="eco-select" /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required className="eco-select" /></label></>}
      <button className="eco-page-action" disabled={busy}>{demo ? "Open demo queue" : "Sign in and load pending reports"}</button>
    </form>
    {error && <p role="alert">{error}</p>}
    {rows?.length === 0 && <p role="status">No reports awaiting review.</p>}
    {rows?.map(row => <article key={row.id} className="mt-5 border-t pt-4">
      <h2 className="eco-card-title">{row.village} · {row.block} · {row.district}</h2>
      <a className="underline" href={"/api/citizen-labs?review=" + row.id}>Download original · {row.report_number}</a>
      <Readings row={row} />
      <form className="flex flex-wrap gap-4" onSubmit={e => {e.preventDefault(); decide(row.id,"approved");}}>
        <label><input type="checkbox" required /> I verified authenticity, sample location, date, units and values against the original and checked the displayed fields for private information.</label>
        <button disabled={busy} className="eco-page-action">Approve and publish</button>
        <button disabled={busy} className="eco-page-action" type="button" onClick={() => decide(row.id,"rejected")}>Reject</button>
      </form>
    </article>)}
  </section>;
}
