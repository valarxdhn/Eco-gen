export const ACTIVE_WATER_SCOPE = Object.freeze({
  state: "Karnataka",
  financialYear: "2026-2027",
  financialYearLabel: "2026–27",
  from: "2026-04-01",
  to: "2027-03-31",
});

// WQMIS district labels and established variants from regional sources.
const districts = [
  ["Bagalkote", "Bagalkot"], ["Ballari", "Bellary"], ["Belagavi", "Belgaum"],
  ["Bengaluru Rural", "Bangalore Rural"], ["Bengaluru Urban", "Bangalore Urban"],
  ["Bidar"], ["Chamarajanagara", "Chamarajanagar"], ["Chikkaballapura", "Chikkaballapur"],
  ["Chikkamagaluru", "Chikmagalur"], ["Chitradurga"], ["Dakshina Kannada", "Dakshin Kannada"],
  ["Davangere", "Davanagere"], ["Dharwad"], ["Gadag"], ["Hassan"], ["Haveri"],
  ["Kalaburagi", "Gulbarga"], ["Kodagu"], ["Kolar"], ["Koppal"], ["Mandya"],
  ["Mysuru", "Mysore"], ["Raichur"], ["Ramanagara", "Ramanagar", "Bengaluru South", "Bangalore South"],
  ["Shivamogga", "Shimoga"], ["Tumakuru", "Tumkur"], ["Udupi"], ["Uttara Kannada"],
  ["Vijayanagar", "Vijayanagara"], ["Vijayapura", "Bijapur"], ["Yadgir"],
];
export const districtNames = districts.map(([name]) => name);
const lower = (value) => typeof value === "string" ? value.toLowerCase() : "";
const districtByLabel = new Map(districts.flatMap(group => group.map(label => [lower(label), group])));

export function canonicalDistrict(value) {
  return districtByLabel.get(lower(value))?.[0] ?? null;
}

export function hasKarnatakaState(value) {
  return lower(value) === lower(ACTIVE_WATER_SCOPE.state);
}

export function inKarnataka(row, district) {
  const actualDistrict = canonicalDistrict(row?.district);
  return hasKarnatakaState(row?.state) && Boolean(actualDistrict) &&
    (!district || actualDistrict === canonicalDistrict(district));
}

export function invalidPublicFilter(message) {
  return Object.assign(new Error(message), { code: "ECOGENE_PUBLIC_FILTER" });
}

export function publicDistrict(params) {
  const states = params.getAll("state");
  if (states.some(value => !hasKarnatakaState(value.trim()))) {
    throw invalidPublicFilter("Public water data is available for Karnataka only.");
  }
  const requested = params.getAll("district").map(value => value.trim()).filter(Boolean);
  const choices = new Set(requested.map(canonicalDistrict));
  if (choices.has(null) || choices.size > 1) throw invalidPublicFilter("Choose one Karnataka district.");
  return choices.values().next().value;
}

export function scopeKarnatakaQuery(query, { district, relation } = {}) {
  const group = district ? districtByLabel.get(lower(district)) : null;
  if (district && !group) throw invalidPublicFilter("Choose a Karnataka district.");
  const stateColumn = relation ? `${relation}.state` : "state";
  // No wildcard patterns or caller-provided PostgREST expressions.
  const filter = (group ?? districts.flat()).map(value => `district.ilike.${value}`).join(",");
  query = query.ilike(stateColumn, ACTIVE_WATER_SCOPE.state);
  return relation ? query.or(filter, { referencedTable: relation }) : query.or(filter);
}

export function publicPagination(page, limit, maximum = 200) {
  const current = Number(page ?? 1);
  const size = Number(limit ?? 25);
  if (!Number.isSafeInteger(current) || current < 1 || !Number.isSafeInteger(size) || size < 1 ||
      !Number.isSafeInteger((current - 1) * Math.min(size, maximum) + maximum)) {
    throw invalidPublicFilter("Page and page size must be positive integers.");
  }
  return { page: current, limit: Math.min(size, maximum) };
}

const isoDay = /^\d{4}-\d{2}-\d{2}$/;
const isoTime = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i;

function validFilterDate(value) {
  if ((!isoDay.test(value) && !isoTime.test(value)) || !Number.isFinite(Date.parse(value))) return false;
  const day = value.slice(0, 10);
  const parsed = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === day;
}

export function dayAfter(value) {
  if (!value || !isoDay.test(value)) return null;
  const midnight = new Date(`${value}T00:00:00Z`);
  midnight.setUTCDate(midnight.getUTCDate() + 1);
  return Number.isFinite(midnight.getTime()) ? midnight.toISOString() : null;
}

export function publicDateRange(from, to) {
  if ((from && !validFilterDate(from)) || (to && !validFilterDate(to))) {
    throw invalidPublicFilter("Choose a valid date range.");
  }
  const end = dayAfter(to);
  if (from && to && (end ? Date.parse(from) >= Date.parse(end) : Date.parse(from) > Date.parse(to))) {
    throw invalidPublicFilter("Choose a valid date range.");
  }
}
