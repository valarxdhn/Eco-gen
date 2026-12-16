import { createHash } from "node:crypto";
import { z } from "zod";
import places from "../../public/data/karnataka-places.json" with { type: "json" };
import { canonicalDistrict } from "./karnatakaScope.js";
import { BIS_LIMITS } from "./wqmisNormalizer.js";

const directory = new Map(Object.entries(places.districts).map(([name, blocks]) => [canonicalDistrict(name), blocks]));

export function validVillage({ district, block, village }) {
  const blocks = directory.get(district);
  return Boolean(blocks && Object.hasOwn(blocks, block) &&
    blocks[block].some(entry => (Array.isArray(entry) ? entry[0] : entry) === village));
}

const label = z.string().trim().min(1).max(160);
export const extraction = z.object({
  lab: label,
  report_number: label,
  tested: z.iso.date().refine(day => day <= new Date().toISOString().slice(0, 10)),
  readings: z.array(z.object({
    parameter: label, value: z.number().nonnegative(), unit: label,
  })).min(1).max(40),
});

export function privateLabRow(place, details, bytes, mime) {
  const hash = data => createHash("sha256").update(data).digest("hex");
  const identity = [details.lab, details.report_number].map(text => text.trim().toLowerCase());
  return { ...place, ...details, document_hash: hash(bytes), report_hash: hash(JSON.stringify(identity)),
    original: bytes.toString("base64"), mime };
}

export function publishedLab({ lab, tested, readings }) {
  return { lab, tested, readings: readings.map(({ parameter, value, unit }) => {
    const key = parameter.toLowerCase();
    const limits = Object.hasOwn(BIS_LIMITS, key) ? BIS_LIMITS[key] : null;
    let reference = null;
    if (key === "ph" && unit.toLowerCase() === "ph") reference = limits.acceptable;
    else if (limits && key !== "residual_chlorine" && key !== "ph" && unit.toLowerCase() === (key === "turbidity" ? "ntu" : "mg/l")) {
      reference = "Acceptable " + limits.acceptable + " · Permissible " + limits.permissible + " " + unit;
    }
    return { parameter, value, unit, reference };
  }) };
}
