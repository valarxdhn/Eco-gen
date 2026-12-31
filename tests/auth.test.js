import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createDemoSessionToken, verifyDemoSessionToken } from "../src/lib/sessionToken.js";

describe("signed demo sessions", () => {
  it("accepts signed staff roles but rejects invalid or altered tokens", () => {
    const previous = process.env.ECOGENE_ADMIN_SECRET;
    process.env.ECOGENE_ADMIN_SECRET = "test-only-session-secret";
    try {
      const token = createDemoSessionToken("staff@example.test", "staff");
      assert.deepEqual(verifyDemoSessionToken(token), { email: "staff@example.test", role: "staff" });
      assert.equal(verifyDemoSessionToken(`${token}x`), null);
      assert.equal(verifyDemoSessionToken(createDemoSessionToken("x", "user")), null);
      const originalNow = Date.now;
      try {
        const issuedAt = Date.now();
        Date.now = () => issuedAt;
        const expiringToken = createDemoSessionToken("staff@example.test", "staff");
        Date.now = () => issuedAt + 8 * 60 * 60 * 1000 + 1;
        assert.equal(verifyDemoSessionToken(expiringToken), null);
      } finally {
        Date.now = originalNow;
      }
    } finally {
      if (previous === undefined) delete process.env.ECOGENE_ADMIN_SECRET;
      else process.env.ECOGENE_ADMIN_SECRET = previous;
    }
  });
});
