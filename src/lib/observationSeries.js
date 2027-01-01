export function observationSeries(points, years = 0) {
  const valid = points.filter(p => Number.isFinite(p.value) && Number.isFinite(p.time))
    .sort((a, b) => a.time - b.time);
  const last = valid.at(-1);
  if (!last) return { rows: [], comparable: false };
  const cutoff = new Date(last.time);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - years);
  const rows = years ? valid.filter(p => p.time >= cutoff.getTime()) : valid;
  // Two samples on the same day cannot be ordered using date alone.
  const comparable = rows.length > 1 && rows.every((p,i) => !i || p.time !== rows[i-1].time);
  const values = rows.map(p => p.value);
  return { rows, comparable, last, min: Math.min(...values), max: Math.max(...values),
    difference: comparable ? Number((last.value - rows[0].value).toPrecision(8)) : null };
}
