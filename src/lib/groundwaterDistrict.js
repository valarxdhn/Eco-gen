import {canonicalDistrict,scopeKarnatakaQuery} from "./karnatakaScope.js";

// CGWB Karnataka manual archives vs the LGD subdistrict directory (2026-09-25).
// Match only an explicit source district AND block. Never infer a district from a station name.
const transfers = [
  ["Kolar","Chikkaballapura",["BAGEPALLI","CHIKBALLAPUR","CHINTAMANI","GAURIBIDANUR","GUDIBANDA","SIDLAGHATTA"]],
  ["Bangalore Rural","Ramanagara",["CHANNAPATNA","KANAKAPURA","MAGADI","RAMANAGARAM"]],
  ["Bellary","Vijayanagar",["HADAGALLI","HAGARIBOMMANAHALLI","HOSPET","KUDLIGI"]],
  ["Davanagere","Vijayanagar",["HARAPANAHALLI"]],
  ["Kalaburagi","Yadgir",["SHAHPUR","SHORAPUR","YADGIR"]],
];
const spelling = {CHIKBALLAPUR:"Chikkaballapura",RAMANAGARAM:"Ramanagara",HOSPET:"Hosapete"};

export function locateObservation(row) {
  const s=row.station;
  const match=transfers.find(([from,,blocks])=>from===s?.district && blocks.includes(s.block));
  if (!match) return row;
  return {...row,station:{...s,source_district:s.district,source_block:s.block,
    district:match[1],block:spelling[s.block]??s.block}};
}

export function groundwaterScope(query,district,block) {
  const incoming=transfers.filter(([,to])=>to===district);
  const outgoing=transfers.find(([from])=>canonicalDistrict(from)===district);
  const relation="station";
  const options={referencedTable:relation};
  // Static allowlisted predicates only. Filter before counts, ordering and row limits.
  query=incoming.length ? query.ilike("station.state","Karnataka") : scopeKarnatakaQuery(query,{district,relation});
  if (incoming.length) {
    const matches=incoming.map(([from,,blocks])=>"and(district.eq."+from+",block.in.("+blocks.join(",")+"))");
    query=query.or(["district.ilike."+district,...matches].join(","),options);
  }
  if (outgoing) query=query.or("block.is.null,block.not.in.("+outgoing[2].join(",")+")",options);
  const alias=Object.keys(spelling).find(code=>incoming.some(([, ,blocks])=>blocks.includes(code)) &&
    spelling[code].toLowerCase()===block?.toLowerCase());
  if(alias) return query.or("block.eq."+alias+",block.ilike."+spelling[alias],options);
  return block ? query.ilike("station.block",block.replace(/[\\%_]/g,"\\$&")) : query;
}
