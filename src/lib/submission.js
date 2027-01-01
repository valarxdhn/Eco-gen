// Keep the same database primary key after a lost response, including photo retries.
export function submission(previous, payload, photo) {
  const key = JSON.stringify(payload);
  return previous?.key === key && previous.photo === photo
    ? previous : { key, photo, id: crypto.randomUUID() };
}

export function enqueue(queue, item, persist) {
  if (queue.some(entry => entry.submission_id === item.submission_id)) return queue;
  const next = [...queue, item];
  return persist(next) ? next : null;
}

export function reconcileQueue(items,delivered,conflicts) {
  return items.filter(item=>!delivered.has(item.submission_id))
    .map(item=>conflicts.has(item.submission_id)?{...item,paused:true}:item);
}
