"use client";

export default function RouteError({ retry }) {
  return (
    <section role="alert">
      <h1 className="text-2xl font-semibold">This page is temporarily unavailable</h1>
      <button className="mt-4 rounded border px-3 py-2" type="button" onClick={() => retry()}>
        Try again
      </button>
    </section>
  );
}
