# Bootcamp verification

Tested the local working tree against Bootcamp reads. The deployed site was unchanged.

## Statewide groundwater

The first request previously combined both data types and exact counts. One level query timed out. Statewide queries now fetch recent records for the selected layer first and obtain exact totals separately. The combined option remains available. A failed count has its own unavailable state and retry. Public statewide successes have a short production cache policy. CDN behaviour is unverified until deployed.

| Local production build check | Observed |
|---|---|
| Combined vs initial level response | 1,616,474 vs 381,186 bytes |
| Compare recent and original results | First 1,000 IDs and order matched for each dataset |
| Mobile levels | Controls in 7.2 s, 123,467 records counted by 8.0 s |
| Switch to chemistry | Controls in 4.5 s, 13,007 records counted by 5.3 s |
| Interrupt totals request | Station selection worked, unavailable total recovered on retry |
| Rapid Ballari to Ramanagara switch | Final district correct, 2,805 levels and 279 chemistry records |
| Kannada at 320 px | No horizontal overflow observed |

These are individual observations. Cold loads can still take several seconds. Recent records are a subset of the totals.

## Community and private laboratory checks

Bootcamp had two reports, zero review records and zero private attachments before and after verification. Anonymous table requests were denied. The nonstaff role check exposed no reports or photos and had no private review read or insert privilege. The report image bucket is private. The public report list currently returns an empty array because verified geographic links are unavailable. The revised bilingual message explains this limitation.

Temporary copies in a rolled-back transaction exercised report statuses, publication restrictions, duplicate receipts, lab review uniqueness and file-type checks. Copies do not reproduce live row policies. Local handler tests with simulated identity and storage covered image processing, retry, duplicate cleanup, moderation, redaction and lab approval.

The local build returned 401 for signed-out staff report access, 503 for the gated lab API and 404 for the disabled review page. No production submissions, changes to existing records, persistent schema changes or switch changes were made.

## Release limits

All 140 automated tests passed with public replay enabled. Lint and production build passed. Real submission, private upload and retrieval, signed-in moderation, and private laboratory approval remain unverified end to end. These require an authorized isolated test environment with test identities and private storage. Keep the private workflow disabled pending those checks.

## Indexed first load after 95f4b20

The existing groundwater_level_dataset_time index starts with dataset_id. For the statewide recent page, query the newest archive and check the first row of the other archive in parallel. Use the original combined database query if a full page cannot be established, timestamps tie or overlap, a check fails, or the archive configuration changes. District filters, exact counts, chemistry and database objects are unchanged.

Two direct Bootcamp comparisons measured 4.73 vs 1.11 seconds and 1.62 vs 0.91 seconds for combined vs parallel reads. Both returned identical level pages. One local production browser run with live reads reached station controls in 3.09 seconds, level count in 5.73 seconds and chemistry controls in 3.54 seconds after switching. These are local timings, not deployed latency guarantees. Both sets of 1,000 IDs and their order matched the original API, with totals 123,467 and 13,007. Rapid switching, 320 px Kannada layout and retry after interrupted totals passed. Lint, build and 141 tests passed with archive replay enabled.

Bootcamp temporary-copy and rollback checks again reached resolved report and approved review states. Local handlers passed simulated attachment retry, duplicate cleanup, approval and redaction. A read-only check under authenticated role without staff claims saw zero reports and images and had no direct lab read or insert privilege. Staff reports returned 401 when signed out. Lab API 503 and page 404 confirmed disabled gates locally. No end-to-end private workflow claim. Only main exists and no real report, file or review was submitted.
