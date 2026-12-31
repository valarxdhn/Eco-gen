# Release and product recommendations

**Decision · Hold broad public release.** Public research value exists today. The next milestone is a resident opening the correct village, interpreting a dated result and reaching a verified testing option.

## Immediate fixes

| Owner | Work | Release evidence required |
|---|---|---|
| Search and data team | E1, E6, E8, E11–12. Preserve hierarchy, aliases and language. | Repeat Beeranal in both languages through link, reload, pagination and download. Validate 19 versus 1,992 on frozen cohort. Verify both district spellings and negative controls. |
| Data steward and UX | E2–5, E7. Lead with observation date, reporting period, recent denominator and coverage. | Test zero, missing, date conflict, missing reference, stale snapshot, no coordinates and API failure separately. Confirm all 13 warnings and no false household verdict. |
| Guide team | E9, E16–17. Separate education, translation and record lookup. | Repeat the question sequence and paraphrases with and without an existing place. Answers distinguish unknowns and cite actual observations. Native review before claiming language completeness. |
| Platform and community teams | E10, E14, E22. Verify missing objects, identity and delivery. | Authorized isolated staging only. Reconcile SQL definitions, role policies, private attachment denial and moderation access. Exercise timeout after acceptance, retry same ID, verify one persisted report, receipt and status. No production test submissions. |

## Important improvements

1. **Lab handoff and export scope** (E13, E15). Carry district into results. Confirm contact and intake dates. Display counts and eligibility before any download, including page versus full result set.
2. **Mobile and comprehension** (E18, E21, E23–24). Keep search first, make browse controls optional, clarify proposed hardware, wrap scientific labels predictably and bind timestamps to successful queries. Test 200% zoom, physical touch, keyboard and screen reader on the complete journey.
3. **Constrained connections** (E19–20). Profile search and alert timing separately from authentication and third-party maps. Track median and tail time by operation before changes. Verify recovery after disconnect and no stale results after rapid district switches.

## Add only when the foundation works

Pilot verified lab intake and shareable evidence first. Private receipts depend on moderation and secure storage. Add reproducible research extracts and opt-in local change history once identifiers and correction dates are stable. See [22 options](MISSING_FEATURES_AND_PRODUCT_ROADMAP.md).

Avoid blanket safety scores, incomparable district league tables, fabricated map pins, mandatory AI downloads, public personal submissions, repeated alerts for imports, and additional pages duplicating filters. Preserve historical evidence with explicit dates.

## Exit criteria

Rebuild the exact candidate. Repeat [the matrix](FUNCTIONAL_TEST_REPORT.md) against configured staging and verify each P1 acceptance condition. Include restricted role tests, mobile Kannada, offline recovery, alerts with newly published records and reconciliation of CSV with source IDs. Keep disabled workflows gated until individually validated. Verify deployment provenance and environment independently before any authorized release. If scope changes or private data becomes visible, halt the rollout and revert to the previously verified application artifact without rewriting source records.

Longer term, make a dated, traceable place record the common starting point for residents, farmers, students and researchers. Judge success by whether a person can explain what was tested, where, when, what remains unknown and what to do next.

## Recovery implementation follow-up

The [E1–E24 checklist](IMPLEMENTATION_REPORT.md) and [retest matrix](FUNCTIONAL_TEST_REPORT.md) supersede the proposed work above for local changes. Do not repeat completed fixes.

1. Obtain an authorized isolated staging database with representative public data, test roles and private storage. Confirm the project, configuration and migration state before any writes. Validate configured page, export and alert reads against identical source IDs. Verify receipt, retry and moderation behavior before adding private tracking.
2. Run a Kannada review with local speakers and a subject specialist. Include native block and village spellings from validated records, missing-result terminology, units and home-testing guidance. Test full browser zoom, physical touch and screen readers. Verify district-to-village navigation through all critical paths.
3. Have participating laboratories confirm contact, sample intake, services and fees with dated evidence. Publish only those confirmed. Separately resolve the 13 chronology conflicts with the reporting authority. Maintain source originals and display warnings until confirmed.
4. Establish authoritative publication, correction and ingestion metadata. Only then distinguish corrections and re-imports in a full history. The local list comparison explicitly limits its claim. No push notifications.
5. Profile real service latency and test deployment origins. Require staging smoke tests, authenticated logout, API recovery, repeatable full-cohort export and a separate release decision.
