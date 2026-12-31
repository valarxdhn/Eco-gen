# EcoGene Watch final release report

**NOT READY FOR PRODUCTION · release gate FAIL.** The requested release was withheld before staging files, committing, pushing or deploying. The database-dependent paths and staging test gaps are detailed below. The existing production deployment was left in place.

## Candidate and source review

- Branch `fix/citizen-recovery-20261231`, worktree `recovery-audit/Eco-gen`. Local HEAD and GitHub origin branch both reported `3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185` during verification. This is a documentation commit over `7a93398aa915dac6334cfd06bdbc7f0293e947c5`. Neither includes the candidate's pending local changes.
- Origin matched [valarxdhn/Eco-gen](https://github.com/valarxdhn/Eco-gen). The pre-report inventory had 40 tracked modifications, 16 untracked files and no staged changes. The full diff and untracked content covered the citizen UI, data projection, AI, translations, tests, coverage snapshot and reports. No unrelated candidate changes were identified. Other worktrees were left alone.
- Reviewed [implementation](IMPLEMENTATION_REPORT.md), [issue register](UX_ISSUE_REGISTER.md), [UX audit](USER_EXPERIENCE_AUDIT.md), [migration comparison](MIGRATION_RECONCILIATION.md) and [readiness report](PRODUCTION_READINESS_REPORT.md). No migration, environment file, lockfile or dependency changes in the pending diff. Git whitespace check passed. Pattern checks of tracked and new content found no apparent private keys or credential literals. Only the example environment template was tracked. No secrets were staged. This is not an independent penetration test.

## Findings

PASS covers only the observed behavior in this candidate. FAIL denotes an observed mismatch. BLOCKED requires a separate target or authorization. NOT VERIFIED means the evidence available is insufficient.

| ID | Status | Release evidence |
|---|---|---|
| U01 | PASS | Both spellings of Dakshina Kannada returned the same 23 chemistry IDs, statewide 120. Alias and unrelated-state guards tested. |
| U02 | PASS | All 13 Yadgir conflicts were found via six date windows. CSV checks retained dates and source plus conflict warning. Upstream chronology remains disputed. |
| U03 | PASS | 27,349 JJM parameter rows, 19,193 numeric including 2,594 zeros, 8,156 nulls including 2,044 arsenic. Measured and missing rows remain distinct. |
| U04 | PASS | Local Mysuru area API returned 148 archive entries with snapshotOnly true. Archive browser replay confirmed the distinction. |
| U05 | PASS | Current Vercel deployment and Git metadata, project URL match and live mode confirmed. This identifies the old deployment only. |
| U06 | FAIL | Both required relations absent. No migration or history repair attempted. |
| U07 | BLOCKED | Validation, private publication rules, photo validation, queue retry and duplicate handling tested locally. No staging submission, receipt, upload, moderation or status transition verified. |
| U08 | PASS | Public English and Kannada navigation, sample dates and missing labels, groundwater chart and menu tested. Native review and gated workflows remain unverified. |
| U09 | PASS | Four Mysuru facilities. Filter, no-match and reset verified. Directory entries do not establish individual test results or prices. |
| U10 | PASS | Live case-normalized aggregate confirmed 12 districts from 13 spellings, 1,992 of 2,044 samples in Yadgir. Vijayapura returned 15. |
| U11 | PASS | Restricted series had zero eligible rows, with header and disclaimer. Separate displayed-page CSV exported 192 parameter rows, including unavailable statuses. |
| U12 | PASS | Five groundwater markers, selection, empty filter, failure without stale markers and reset exercised with real API response replay. |
| U13 | PASS | Village hierarchy survived language change and refresh. Invalid selection rejected. |
| U14 | PASS | Escape closed the mobile menu from the toggle and inside navigation, returning focus at 320 and 360 px. |
| U15 | PASS | All eight requested questions covered by a 20-turn handler check. No tested general question required a district. |
| U16 | NOT VERIFIED | Anonymous device sign-in guidance and absence of staff fetches passed. Signed-in and expired-session paths require staging accounts. |
| U17 | PASS | Public headings, district glossary, menu focus and accessible-name checks passed within the browser scope. Physical assistive technology was not exercised. |

## Database and security gate

**FAIL for full release.** The intended Vercel production Supabase URL matched the connected project. Live mode and both public and service credential entries were confirmed without printing values. Only its default database branch was available. No independent staging project was identified.

The 26 ledger entries matched the previous read-only version, name and SQL fingerprint comparison. Of 31 local files, 11 match by version and normalized text, three match under alternate timestamps and 17 have no text match. Existing snapshot tables demonstrate why a missing file identifier does not prove an unapplied change. Do not apply five migrations on the basis of the count gap.

- `public.staff_measurements` is absent. The non-demo combined staff source in `src/app/api/readings/route.js` queries it. Public government-only and live-only paths bypass this dependency. The published view is not an equivalent staff union. This is a known capability gap, not evidence that all public reads fail.
- `public.citizen_lab_reviews` is absent. The review API needs private originals, hashes, pending status and reviewer metadata. The existing lab records table has a different purpose. The feature flag remains off. This table is separate from ordinary community reports.
- 58 public policies, no public tables without RLS, two private buckets and four storage object policies were observed. Anonymous SELECT on the published reports view and authenticated staff/admin policy definitions were inspected. Effective access under test identities and private-object denial remain **NOT VERIFIED**. Do not substitute production writes for staging checks.

## Release activity

| Operation | Outcome |
|---|---|
| Release commit and hash | BLOCKED · no release commit exists |
| GitHub push | BLOCKED · remote branch unchanged by this run |
| New Vercel deployment | BLOCKED · no new deployment ID or release URL |
| Existing production | [ecogene-watch.vercel.app](https://ecogene-watch.vercel.app/) · `dpl_A7MoGPkTuhQgjV3dghFVgxaJAf2u` · recorded revision `bb411146f82e26a9a8dd5d7695750aacd006b7fd` |
| Post-deployment checks | BLOCKED · no new release to verify |
| Rollback | Not triggered. No database changes or production operations to undo. |

Vercel reports the configured production branch as `main`, while the existing deployment records `codex/local-water-coverage`. A future push to the recovery branch does not prove production promotion. Verify an explicit production deployment from the exact authorized SHA and the domain alias. Do not merge to main or alter branch configuration implicitly.

## Regression tests

- **PASS** · npm test 117/117 across 10 suites, ESLint and production build. Next generated 84/84 static outputs. System certificate trust was enabled for build-time font retrieval. No second release-packaging build was warranted after the failed gate.
- **PASS** · Local handler harness used only GET and HEAD for outbound Supabase reads. It checked groundwater, samples, area alerts, exports, chronological conflicts, AI and invalid input. All 20 AI requests returned HTTP 200. Eighteen educational turns included pollution, water pollution, TDS, conservation, Kannada explanation and its causes. Mangaluru quality and Mysuru levels correctly reported unavailable matching evidence. Separate location tests returned dated observations for Dakshina Kannada, Yadgir and Mysuru. The guide has a bounded bilingual vocabulary. Arbitrary unseen questions are not guaranteed.
- **PASS** · Local Chrome journeys used read-only public response replay for data-backed views and intercepted failures for reports. An invalid form had five invalid controls and no POST. A language switch kept the attempted submission count at one. Simulated 409 preserved the queue. A Kannada Beeranal sample and a groundwater chart rendered at 320 px. Browser retry, archive, anonymous access and export checks passed. These are not end-to-end staging writes.
- **Production baseline only** · Vercel health returned 200 and connected, public reports 200, citizen lab API 503 with the workflow gated. Live Dakshina Kannada chemistry still returned zero and Mysuru returned 148 with snapshotOnly false. Candidate improvements remain local.
- **PASS** · 22 route entries at 320, 360, 390, 768, 1024, 1440 and 1920 px. Twenty-one reachable destinations including redirects. The disabled /water-quality/review returned the expected 404. No page exceptions or document overflow. In the initial sweep four intended English captures were still Kannada during locale restoration. Discarded these captures and repeated groundwater, districts, research and AI after waiting for the requested document language. All eight repeated locale checks matched. No unnamed controls among the sampled Chrome accessibility tree roles. A language match does not certify every string, physical device or screen reader.

## Authorization and correction required

1. Provide a separate authorized staging database and application origin, staff and reviewer test roles, private test storage and a safe notification sink. The audited live database must not be used for test writes.
2. Follow [the reconciliation plan](MIGRATION_RECONCILIATION.md). Review the isolated staff view repair against 20261209120000 and the separate citizen review definition 20261216040855 on the clone. Verify prerequisites, access grants, denied access, retention of private originals and rollback. Obtain explicit approval for reviewed production database changes separately. Do not apply a count-based migration batch.
3. Verify real staging submissions with and without images, receipt persistence, duplicate IDs, uncertain delivery, failed storage, cleanup, redaction, approval, rejection, audit logging and expired sessions. Resolve any failures before promoting.
4. Recheck remote divergence, production bindings and the candidate. Once gates pass, prepare the single requested release commit, verify its pushed SHA, promote only that revision and smoke-test the production domain. If a critical regression occurs, retain logs and restore the prior verified deployment alias without reversing database changes automatically.


## Current recovery release decision · NOT READY

This local implementation pass supersedes earlier counts above. Git HEAD remained 3aaa384dd11ecd3fc16dfd03b216c67a7bd3e185 on fix/citizen-recovery-20261231. The candidate includes pre-existing uncommitted recovery changes. No release commit exists for this work. No staging of files, push, merge, rollout, new deployment ID or post-deployment test. Production is unchanged by this pass.

| Gate | Result | Basis |
|---|---|---|
| Local automated suite | PASS | 125/125 tests, 10 suites, no skips. ESLint exited 0 including the new repeatable browser script. Production build exited 0. |
| Browser | PARTIAL | 22 paths in both languages at nine widths, expected gated 404 and no scan exceptions. 36 scoped passes, 14 partial and three blocked across T1–53. |
| Data | PARTIAL | 2,044 distinct JJM sample IDs, 19 Beeranal, 13 chronology conflicts. 19,193 numeric of 27,349 with 2,594 real zeros. 23 Dakshin Kannada records rechecked by SQL, two saved alias responses with identical IDs in a 120-row statewide chemistry capture. No hosted origin-to-DB validation of the complete candidate. |
| Exports | PARTIAL | Beeranal replay passed for both page and full selection. Separate public series unavailable on local preview. No database snapshot isolation or immutable public revisions. |
| Database and security | BLOCKED | See [migration checks](MIGRATION_RECONCILIATION.md). Role boundaries, document privacy, expired sessions and real submission lifecycle require staging. |
| Deployment | NOT VERIFIED | Prior production mapping is historical. Local origin checks required localhost for production-mode POSTs. Confirm intended public origin, Vercel branch, deployment revision, all required variable names and database target again before release. No origin policy weakened. |

The [original priority register](FINAL_ISSUE_REGISTER.md) has 12 fixed, ten partial and two blocked locally. E11 and E12 were handled alongside the P1 work. For the latest execution groups E1–12 = 9 fixed / 2 partial / 1 blocked, E13–22 = 2 / 7 / 1, E23–24 = 1 / 1 / 0. Partial status on language and dates precludes a broad P1 clearance.

Retain the existing production artifact. On a future authorized release, record its immutable deployment ID and environment first. Verify real staging reads and writes against the intended isolated database, then smoke-test public scope, CSV, alert chronology, identity denial and site origin before promotion. If a regression appears, halt, preserve sanitized evidence and restore the previously verified application artifact. Do not roll back government records. No production schema change in this candidate.

## District dashboard follow-up

[Latest verification, changed files and screenshots](STAGING_AND_DISTRICT_REPORT.md). Local tests now pass 130/130 with the isolated public archive enabled. Lint and production build passed. Only Bootcamp main was used for read-only catalog and published-data checks. No isolated Supabase branch exists. E10 and E14 remain blocked. Release decision remains **NOT READY**.

The [in-memory PostgreSQL rehearsal](MIGRATION_RECONCILIATION.md#supplemental-isolated-sql-rehearsal) passed for the proposed view, lab review table and community constraint subset. These results improve SQL confidence only. Supabase end-to-end staging and release remain blocked.
