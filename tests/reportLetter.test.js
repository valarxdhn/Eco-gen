import test from "node:test";
import assert from "node:assert/strict";
import { draftInput, prepareLetter, approvedLetter, sendLetter } from "../src/lib/reportLetter.js";
import { reportBlocks } from "../src/lib/reportBlocks.js";

const input = { title: "Water supply issue", category: "Water supply concerns", description: "Tap stopped working yesterday.",
  concern_date: "2026-12-10", area: "Bannanje", district: "Udupi", block: "Udupi", service: "rural" };

test("district and jurisdiction validation rejects mismatches", () => {
  assert.equal(Object.keys(reportBlocks).length, 31);
  assert.ok(draftInput.safeParse(input).success);
  assert.equal(draftInput.safeParse({ ...input, block: "Ilkal" }).success, false);
  assert.equal(draftInput.safeParse({ ...input, service: "bwssb" }).success, false);
  assert.equal(draftInput.safeParse({ ...input, service: "someone@example.com" }).success, false);
});

test("reviewed text is bound to its report and department, delivery is idempotent", async t => {
  const env = { ...process.env };
  t.after(() => { process.env = env; });
  Object.assign(process.env, { RESEND_API_KEY: "test", REPORT_EMAIL_FROM: "test@example.com",
    REPORT_SIGNING_SECRET: crypto.randomUUID(), ECOGENE_REPORT_EMAIL: "enabled" });
  const draft = await prepareLetter(input, async () => ({ reply: "Please inspect the supply." }), true);
  const report = { ...input, area: "Bannanje, Udupi, Udupi" };
  const letter = approvedLetter(draft, report);
  assert.equal(letter.to, "parihara.rdwsd@gmail.com");
  assert.equal(approvedLetter({ ...draft, service: "pollution" }, report), null);
  assert.equal(approvedLetter({ ...draft, body: "edited" }, report), null);
  assert.equal(approvedLetter(draft, { ...report, title: "Changed" }), null);
  assert.equal(await sendLetter(letter, "id", async (_, options) => {
    assert.equal(options.headers["Idempotency-Key"], "community-id");
    assert.equal(JSON.parse(options.body).text, draft.body);
    return Response.json({ id: "mock" });
  }), "accepted");
  assert.equal(await sendLetter(letter, "id", async () => new Response("", {status:403})), "failed");
  assert.equal(await sendLetter(letter, "id", async () => { throw Error(); }), "unknown");
});

test("AI failure preserves the original account without enabling delivery", async () => {
  const draft = await prepareLetter({ ...input, service: "pollution" }, async () => { throw Error(); }, false);
  assert.equal(draft.ai, false);
  assert.equal(draft.token, null);
  assert.ok(draft.body.includes(input.description));
  assert.equal(draft.department.email, "memsecy@kspcb.gov.in");
});
