import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {locateObservation} from "../src/lib/groundwaterDistrict.js";

const {districts}=JSON.parse(readFileSync(new URL("../public/data/karnataka-places.json",import.meta.url)));

test("Station groups have LGD counterparts and preserve the published labels",()=>{
  for(const [district,blocks,name,lgd=name] of [
    ["Kolar","BAGEPALLI CHIKBALLAPUR CHINTAMANI GAURIBIDANUR GUDIBANDA SIDLAGHATTA","Chikkaballapura"],
    ["Bangalore Rural","CHANNAPATNA KANAKAPURA MAGADI RAMANAGARAM","Ramanagara","Bengaluru South"],
    ["Bellary","HADAGALLI HAGARIBOMMANAHALLI HOSPET KUDLIGI","Vijayanagar","Vijayanagara"],
    ["Davanagere","HARAPANAHALLI","Vijayanagar","Vijayanagara"],
    ["Kalaburagi","SHAHPUR SHORAPUR YADGIR","Yadgir"],
  ]) for(const block of blocks.split(" ")){
    const input={station:{district,block},measured_value:0};
    const mapped=locateObservation(input);
    assert.equal(mapped.station.district,name);
    assert.ok(Object.keys(districts[lgd]).some(b=>b.toUpperCase()===mapped.station.block.toUpperCase()));
    assert.equal(mapped.station.source_district,district);
    assert.equal(mapped.station.source_block,block);
    assert.equal(input.station.district,district);
    assert.equal(mapped.measured_value,0);
  }
});

test("Missing blocks and unrelated source pairs stay unchanged",()=>{
  for(const [district,block] of [["Kolar",null],["Kolar","YADGIR"],["Bellary","SANDUR"],["Davanagere","HOSPET"],["Yadgir",null]]){
    const row={station:{district,block}};
    assert.equal(locateObservation(row),row);
  }
});
