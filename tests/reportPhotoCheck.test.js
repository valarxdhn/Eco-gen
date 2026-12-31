import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { checkReportPhoto } from "../src/lib/ecogene-ai/photoCheck.js";

async function reportForm(blank = false) {
  const image = await sharp({
    create: { width: 16, height: 16, channels: 3, background: "white" },
  })
    .composite(blank ? [] : [{input: Buffer.from('<svg width="16" height="16"><rect width="8" height="16"/></svg>')}])
    .png()
    .toBuffer();
  const form = new FormData();
  form.append("image", new Blob([image], { type: "image/png" }), "sample.png");
  form.append("category", "Visible particles");
  form.append("description", "Floating debris near the bank.");
  return form;
}
test("valid photo waits for manual moderation without any provider", async()=>{
  for(const blank of [true,false]){
    const result=await checkReportPhoto(await reportForm(blank));
    assert.equal(result.status,"manual_review");
    assert.equal(result.observations,undefined);
  }
});
test("missing, spoofed, oversized and corrupt photos are rejected",async()=>{
  const form=new FormData();
  await assert.rejects(checkReportPhoto(form),{status:400});
  for(const bytes of ["bad",new Uint8Array(3145729),new Uint8Array([137,80,78,71,13,10,26,10])]){
    form.set("image",new Blob([bytes],{type:"image/png"}),"x.png");
    await assert.rejects(checkReportPhoto(form),{status:400});
  }
});
