// Render and cache only complete selections. Limiting concurrency keeps other map layers responsive.
export async function loadInfrastructure(url, signal, request = fetch) {
  const [path, search] = url.split("?");
  const params = new URLSearchParams(search);
  const seen = new Set();
  const pages = [];
  let total;
  let limit;

  async function read(page) {
    signal.throwIfAborted();
    const query = new URLSearchParams(params);
    query.set("page", String(page));
    const response = await request(path + "?" + query, { signal });
    if (!response.ok) throw new Error("Infrastructure page unavailable");
    const data = await response.json();
    signal.throwIfAborted();
    if (page === 1) {
      total = data.total;
      limit = data.limit;
      if (!Number.isSafeInteger(total) || total < 0 || !Number.isSafeInteger(limit) || limit < 1) {
        throw new Error("Invalid infrastructure count");
      }
    }
    const expected = Math.min(limit, total - (page - 1) * limit);
    if (data.page !== page || data.limit !== limit || data.total !== total ||
        !Array.isArray(data.infrastructure) || data.infrastructure.length !== expected) {
      throw new Error("Incomplete infrastructure selection");
    }
    for (const row of data.infrastructure) {
      const key = row.osm_type + "/" + row.osm_id;
      if (!row.osm_type || !row.osm_id || seen.has(key)) throw new Error("Invalid infrastructure identity");
      seen.add(key);
    }
    pages[page - 1] = data.infrastructure;
    return data;
  }

  const first = await read(1);
  const count = Math.ceil(total / limit);
  for (let page = 2; page <= count; page += 2) {
    await Promise.all([read(page), page < count && read(page + 1)]);
  }
  return { ...first, infrastructure: pages.flat() };
}
