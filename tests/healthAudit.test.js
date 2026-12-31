import { it } from "node:test";
import assert from "node:assert/strict";
import { matchesProjectHost } from "../src/lib/supabase.js";

it("reports only the intended HTTPS project origin as a match", () => {
  const expected = "https://ytbzwvtcptjdswrgumyz.supabase.co";
  assert.equal(matchesProjectHost(expected), true);
  for (const value of [undefined, "", expected + ".example.org", expected.replace("https", "http")]) {
    assert.equal(matchesProjectHost(value), false);
  }
});
