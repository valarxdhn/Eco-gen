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
test("photo assessment uses the report context and a metadata-free JPEG copy", async () => {
  const form = await reportForm();
  const result = await checkReportPhoto(form, {
    apiKey: "test",
    inspect: async ({ image, category, description }) => {
      const meta = await sharp(image).metadata();
      assert.equal(meta.format, "jpeg");
      assert.equal(meta.exif, undefined);
      assert.equal(category, form.get("category"));
      assert.equal(description, form.get("description"));
      return {
        text: JSON.stringify({ status: "relevant", observation: "debris" }),
      };
    },
  });
  assert.deepEqual(Object.keys(result), ["status", "reason", "observations"]);
  assert.equal(result.status, "relevant");
  assert.equal(form.get("image").type, "image/png");
});
test("missing credential skips the provider", async () => {
  let called = false;
  await assert.rejects(
    checkReportPhoto(await reportForm(), {
      apiKey: "",
      inspect: () => {
        called = true;
      },
    }),
  );
  assert.equal(called, false);
});
test("provider failure or unrecognized output never becomes a relevance verdict", async () => {
  const form = await reportForm();
  for (const inspect of [
    async () => {
      throw Error("upstream unavailable");
    },
    async () => ({ text: '{"status":"relevant","observation":"unreviewed"}' }),
  ])
    await assert.rejects(checkReportPhoto(form, { apiKey: "test", inspect }));
});

test("near-uniform photos return uncertain before contacting the provider", async () => {
  const result = await checkReportPhoto(await reportForm(true), { apiKey:"test", inspect:assert.fail });
  assert.equal(result.status, "uncertain");
});
test("a transient upstream failure retries once and unclear evidence wins", async () => {
  let attempts=0;
  const result=await checkReportPhoto(await reportForm(), {apiKey:"test",inspect:async()=>{
    if (++attempts===1) throw Object.assign(Error("Unavailable"),{status:503});
    return {text:JSON.stringify({status:"unrelated",observation:"unclear"})};
  }});
  assert.equal(attempts,2);
  assert.equal(result.status,"uncertain");
});
