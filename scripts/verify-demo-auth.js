import assert from "node:assert/strict";

const root = process.argv[2] || "http://127.0.0.1:3416";
const origin = new URL(root).origin;
if (!["127.0.0.1", "localhost", "::1"].includes(new URL(root).hostname)) {
  throw new Error("The demo authentication check requires a local server.");
}

let response = await fetch(new URL("/api/auth/session", root));
assert.equal((await response.json()).demo, true, "The local server must be in demo mode.");
response = await fetch(new URL("/api/readings?scope=staff", root));
assert.equal(response.status, 401);
response = await fetch(new URL("/api/auth/session", root), {
  method: "POST",
  headers: { "content-type": "application/json", origin: "https://untrusted.example" },
  body: "{}",
});
assert.equal(response.status, 403);
response = await fetch(new URL("/api/auth/session", root), {
  method: "POST",
  headers: { "content-type": "application/json", origin },
  body: JSON.stringify({ email: "staff@example.test", password: "test-password" }),
});
assert.equal(response.status, 200);
const session = await response.json();
assert.equal(session.authenticated, true);
assert.equal(session.demo, true);
const cookie = response.headers.get("set-cookie").split(";")[0];
response = await fetch(new URL("/api/auth/session", root), { headers: { cookie } });
assert.equal((await response.json()).authenticated, true);
response = await fetch(new URL("/api/readings?scope=staff", root), { headers: { cookie } });
assert.equal(response.status, 200);
assert.ok(Array.isArray((await response.json()).readings));
response = await fetch(new URL("/api/auth/session", root), { headers: { cookie: cookie + "tampered" } });
assert.equal((await response.json()).authenticated, false);
response = await fetch(new URL("/api/auth/session", root), { method: "DELETE", headers: { cookie, origin } });
assert.equal(response.status, 200);
console.log("Demo sign-in, staff readings, session validation, logout and origin checks passed.");
