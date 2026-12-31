// The initial live response establishes a baseline. An archive never consumes a live ID.
export function liveFlags(previous, result) {
  if (result.snapshotOnly) return {previous, fresh:[]};
  const next = new Set(previous);
  const fresh = [];
  for (const row of result.alerts) {
    if (!row.recent || row.archived || !row.id || next.has(row.id)) continue;
    if (previous) fresh.push(row);
    next.add(row.id);
  }
  return {previous:next, fresh};
}
