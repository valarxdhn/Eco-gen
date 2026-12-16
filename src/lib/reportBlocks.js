import directory from "../../public/data/karnataka-places.json" with { type: "json" };
import { canonicalDistrict } from "./karnatakaScope.js";

export const reportBlocks = Object.fromEntries(
  Object.entries(directory.districts).map(([district, blocks]) =>
    [canonicalDistrict(district), Object.keys(blocks).sort()]),
);

export function validArea(district, block) {
  return Object.hasOwn(reportBlocks, district) && reportBlocks[district].includes(block);
}
