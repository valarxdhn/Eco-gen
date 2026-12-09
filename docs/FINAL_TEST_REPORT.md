# Test report

| Check | Result |
| --- | --- |
| Node 22 lockfile installation | Passed. npm reported zero known vulnerabilities and existing ESLint peer warnings. |
| Lint | Passed. |
| Unit tests | 64 passed, none failed or skipped. |
| Production build | Passed, 77 static pages generated. |
| Public API and routes | 29 read-only API checks and 18 route responses passed against the configured hosted project. Three unsupported state overrides were rejected. |
| Browser and actual data | Redesigned Yadgir results displayed 1,992 samples. Kolar displayed the WQ4 section. |
| Database integration | Local bootstrap and candidate staff-view security checks passed. Hosted direct anonymous read exposed five Delhi government rows. |
| Authentication and staff | Signed-out boundaries passed. Signed-in hosted workflows and the combined staff feed remain unverified. |
| WQ6/L1/L2 | Hosted counts and geography were checked. Fresh WQ6 source reconciliation and statewide L2 sample coverage remain open. |

See the [merge-readiness report](REDESIGN_MERGE_READINESS.md) for exact conditions and limitations.

On the subsequent integration revision, 64 tests and the production build passed again. A local database regression verified five Delhi fixtures and a missing district are excluded from anonymous and authenticated published reads, with service-role access preserved. The isolated demo authentication smoke check verified same-origin sign-in, staff readings, signed-session tampering, logout, anonymous denial, and cross-origin denial. The local IPv4 same-origin sign-in had previously returned 403; the proxy now uses the request Host when no explicit app origin is configured.

The policy-only and staff-view candidates were subsequently tested together in an isolated bootstrap with the original scope migration omitted. The five-Delhi role regression passed, and the local policy rollback restored prior access. Lint, 64 tests, the production build, local demo sign-in, and 18 demo route checks passed again. The existing master preview passed 29 read-only hosted API checks. Hosted staff authentication was not tested.
