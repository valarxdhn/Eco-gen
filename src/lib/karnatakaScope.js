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
  ["Chikkamagaluru", "Chikmagalur"], ["Chitradurga"], ["Dakshina Kannada"],
  ["Davangere", "Davanagere"], ["Dharwad"], ["Gadag"], ["Hassan"], ["Haveri"],
  ["Kalaburagi", "Gulbarga"], ["Kodagu"], ["Kolar"], ["Koppal"], ["Mandya"],
  ["Mysuru", "Mysore"], ["Raichur"], ["Ramanagara", "Ramanagar"],
  ["Shivamogga", "Shimoga"], ["Tumakuru", "Tumkur"], ["Udupi"], ["Uttara Kannada"],
  ["Vijayanagar", "Vijayanagara"], ["Vijayapura", "Bijapur"], ["Yadgir"],
];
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

export function publicDateRange(from, to) {
  if ((from && !Number.isFinite(Date.parse(from))) ||
      (to && !Number.isFinite(Date.parse(to))) || (from && to && Date.parse(from) > Date.parse(to))) {
    throw invalidPublicFilter("Choose a valid date range.");
  }
}
