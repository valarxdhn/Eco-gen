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
