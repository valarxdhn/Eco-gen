import { OSM_INFRA_CATEGORIES } from "./osmAreas.js";

const DEFAULT_ENDPOINTS = [
  process.env.OVERPASS_API_URL,
  ...(process.env.OVERPASS_API_URLS ? process.env.OVERPASS_API_URLS.split(",") : []),
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
  .map((u) => (u || "").trim())
  .filter((u, idx, arr) => u.length > 0 && arr.indexOf(u) === idx);

const queryCache = new Map();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
let lastRequestAt = 0;

/**
 * Validate bounding box [south, west, north, east] within reasonable limits
 * so we never query the entire planet dataset.
 */
export function validateBbox(bbox) {
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    return { ok: false, error: "Bounding box must be [south, west, north, east]." };
  }
  const [s, w, n, e] = bbox.map(Number);
  if (![s, w, n, e].every(Number.isFinite)) {
    return { ok: false, error: "Bounding box coordinates must be finite numbers." };
  }
  if (s >= n || w >= e || s < -90 || n > 90 || w < -180 || e > 180) {
    return { ok: false, error: "Invalid bounding box orientation or range." };
  }
  if (n - s > 3.0 || e - w > 3.0) {
    return {
      ok: false,
      error: "Bounding box span too large (max 3.0° × 3.0° per query to respect Overpass limits).",
    };
  }
  return { ok: true, bbox: [s, w, n, e] };
}

/**
 * Build an Overpass QL query for selected water infrastructure categories.
 */
export function buildOverpassQuery({ bbox, categories = [], timeoutSec = 90 }) {
  const [s, w, n, e] = bbox;
  const activeCats =
    categories.length > 0
      ? OSM_INFRA_CATEGORIES.filter((c) => categories.includes(c.id))
      : OSM_INFRA_CATEGORIES;

  const statements = [];
  for (const cat of activeCats) {
    for (const [k, v] of cat.tags) {
      statements.push(`  node["${k}"="${v}"](${s},${w},${n},${e});`);
      statements.push(`  way["${k}"="${v}"](${s},${w},${n},${e});`);
      if (cat.id === "reservoir" || cat.id === "waterway") {
        statements.push(`  relation["${k}"="${v}"](${s},${w},${n},${e});`);
      }
    }
  }

  return `[out:json][timeout:${timeoutSec}];\n(\n${statements.join("\n")}\n);\nout center;`;
}

/**
 * Extract representative coordinates from an OSM node, way, or relation.
 * Never assigns random coordinates. Returns null if missing/invalid.
 */
export function extractElementCoordinates(el) {
  if (!el || !el.type) return null;

  if (el.type === "node") {
    const lat = Number(el.lat);
    const lon = Number(el.lon);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { latitude: lat, longitude: lon };
    }
    return null;
  }

  if (el.center && Number.isFinite(Number(el.center.lat)) && Number.isFinite(Number(el.center.lon))) {
    return {
      latitude: Number(el.center.lat),
      longitude: Number(el.center.lon),
    };
  }

  if (Array.isArray(el.geometry) && el.geometry.length > 0) {
    const validPts = el.geometry.filter(
      (pt) => pt && Number.isFinite(Number(pt.lat)) && Number.isFinite(Number(pt.lon))
    );
    if (validPts.length > 0) {
      const lat = validPts.reduce((acc, p) => acc + Number(p.lat), 0) / validPts.length;
      const lon = validPts.reduce((acc, p) => acc + Number(p.lon), 0) / validPts.length;
      return {
        latitude: Number(lat.toFixed(6)),
        longitude: Number(lon.toFixed(6)),
      };
    }
  }

  return null;
}

export function classifyOsmTags(tags = {}) {
  if (tags.man_made === "water_well") return "water_well";
  if (tags.amenity === "drinking_water") return "drinking_water";
  if (tags.man_made === "water_tower") return "water_tower";
  if (tags.landuse === "reservoir" || tags.man_made === "reservoir_covered") return "reservoir";
  if (tags.natural === "spring") return "spring";
  if (tags.waterway === "stream" || tags.waterway === "river") return "waterway";
  if (tags.man_made === "water_works") return "water_works";
  if (tags.man_made === "storage_tank") return "storage_tank";
  return null;
}

export function normalizeOverpassElements(elements = [], { state = "", district = "" } = {}) {
  const retrievedAt = new Date().toISOString();
  const records = [];
  const invalid = [];

  for (const el of elements) {
    if (!el || !el.id || !el.type) {
      invalid.push({ element: el, reason: "Missing OSM id or type" });
      continue;
    }
    const coords = extractElementCoordinates(el);
    if (!coords) {
      invalid.push({ osm_id: el.id, osm_type: el.type, reason: "Missing or invalid coordinates" });
      continue;
    }
    const tags = el.tags && typeof el.tags === "object" ? el.tags : {};
    const infraType = classifyOsmTags(tags);
    if (!infraType) {
      invalid.push({ osm_id: el.id, osm_type: el.type, reason: "Unrecognized water infrastructure tags" });
      continue;
    }

    records.push({
      osm_id: Number(el.id),
      osm_type: el.type,
      name: String(tags.name || tags["name:en"] || tags.operator || "").trim(),
      infrastructure_type: infraType,
      latitude: coords.latitude,
      longitude: coords.longitude,
      village: String(tags["addr:village"] || tags.village || tags["addr:hamlet"] || "").trim(),
      gram_panchayat: String(tags["addr:panchayat"] || "").trim(),
      block: String(tags["addr:subdistrict"] || tags["addr:block"] || "").trim(),
      district: String(tags["addr:district"] || district || "").trim(),
      state: String(tags["addr:state"] || state || "").trim(),
      osm_tags: tags,
      source: "OpenStreetMap (Overpass API)",
      retrieved_at: retrievedAt,
    });
  }

  return { records, invalid };
}

/**
 * Execute a rate-limited, cached, retry-capable POST query against Overpass API.
 */
export async function fetchOverpassInfrastructure({
  bbox,
  categories = [],
  state = "",
  district = "",
  endpoints = DEFAULT_ENDPOINTS,
}) {
  const check = validateBbox(bbox);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const query = buildOverpassQuery({ bbox: check.bbox, categories, timeoutSec: 90 });
  const endpointList = Array.isArray(endpoints) && endpoints.length > 0 ? endpoints : DEFAULT_ENDPOINTS;
  const cacheKey = JSON.stringify([endpointList, query, state, district]);
  const cached = queryCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { ...cached.data, fromCache: true };
  }

  // Polite rate limiting: at least 2000ms between live Overpass requests
  const sinceLast = Date.now() - lastRequestAt;
  if (sinceLast < 2000) {
    await new Promise((r) => setTimeout(r, 2000 - sinceLast));
  }
  lastRequestAt = Date.now();

  const deadline = Date.now() + 28000;
  let lastErr;
  for (const endpoint of endpointList) {
    for (let attempt = 0; attempt <= 1; attempt++) {
      const startedAt = startTimer();
      try {
        if (Date.now() >= deadline) throw new Error("Geographic source timed out.");
        const res = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "EcoGeneWatch/1.0 (Community Water Telemetry; ODbL)",
          },
          body: `data=${encodeURIComponent(query)}`,
          signal: AbortSignal.timeout(Math.max(1, Math.min(10000, deadline - Date.now()))),
        });

        logPerformance("government_request", {
          route: "overpass",
          status: res.ok ? "ok" : "http_error",
          http_status: res.status,
          duration_ms: elapsedMs(startedAt),
          attempt: attempt + 1,
          retry_count: attempt,
        });

        if (res.ok) {
          const json = await res.json();
          const elements = Array.isArray(json.elements) ? json.elements : [];
          const { records, invalid } = normalizeOverpassElements(elements, { state, district });
          const result = {
            rawCount: elements.length,
            records,
            invalid,
            query,
            endpoint,
            fromCache: false,
          };
          if (queryCache.size >= 100) queryCache.delete(queryCache.keys().next().value);
          queryCache.set(cacheKey, { ts: Date.now(), data: result });
          return result;
        }

        lastErr = new Error(`Overpass API (${endpoint}) returned HTTP ${res.status}`);
        if (res.status !== 429 && res.status < 500) break;
      } catch (err) {
        lastErr = err;
        logPerformance("government_request", {
          route: "overpass",
          status: "error",
          timeout: err?.name === "TimeoutError" || err?.name === "AbortError",
          duration_ms: elapsedMs(startedAt),
          attempt: attempt + 1,
          retry_count: attempt,
        });
      }

      if (attempt < 1) {
        await new Promise((r) => setTimeout(r, Math.min(5000, 600 * (2 ** attempt))));
      }
    }
  }

  throw lastErr || new Error("All configured Overpass API mirrors failed");
}
import { elapsedMs, logPerformance, startTimer } from "./performance.js";
