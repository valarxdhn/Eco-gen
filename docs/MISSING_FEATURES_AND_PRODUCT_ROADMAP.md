# Product roadmap · 31 December 2026

These are opportunities, not implemented changes or measured demand. Frequency is a planning hypothesis. Missing means the specific end-to-end capability was not found in the inspected public or recovery journeys. Five missing capabilities across 22 options. Only two register entries use missing functionality as their primary defect category. The remaining proposed additions are product choices.

| # | Capability | State | User problem and benefit | Likely use | Prerequisite | Priority, feasibility and value |
|---|---|---|---|---|---|---|
| 1 | District dashboard | Extend | Citizens need one place to see dates, coverage and next action | Each lookup | Existing district and sample aggregates, separate method denominators | P1 small, reuse homepage, high value |
| 2 | Village and panchayat exploration | Extend | Rural users need exact matches without district fallback | Each lookup | Verified hierarchy IDs, aliases and coverage matrix | P1 medium, high value even without observations |
| 3 | Historical trends | Extend | Farmers and students need change at the same station | Seasonally | Station ID, compatible method, units and dates | P2 medium, worthwhile where repeated samples exist |
| 4 | District comparisons | Extend | Planners want testing gaps, not misleading rankings | Quarterly | Matching year, sample frame and denominators | P2 medium, keep coverage comparison, defer unequal quality rankings |
| 5 | Contaminant explanations | Extend | Families need to interpret an unfamiliar parameter | Per result | Reviewed bilingual glossary beside units | P1 small, high value |
| 6 | Drinking-water reference comparisons | Extend | Citizens need to understand a published flag | Per result | Versioned standard, intended use, units, method and missing rules | P1 substantial, show only after expert review |
| 7 | Risk indicators | Defer | Citizens want a quick summary without false certainty | Each lookup | Validated methodology, uncertainty and dated input coverage | P2 high cost, avoid composite scores with current gaps |
| 8 | Verified laboratory intake details | Missing | Households need contact, services and fees before travel | Per testing need | Facility owner, dated confirmation, contact and availability workflow | P1 medium ongoing effort, start small |
| 9 | Citizen reporting | Validate | Residents need acknowledgement when raising concerns | Incident driven | Staging storage, delivery, moderation owner and idempotency | P1 essential before promotion |
| 10 | Private receipt lookup | Missing | Reporters need progress without public identity | After submission | Secure scoped lookup, review state, access tests and retention | P2 medium, build after delivery verification |
| 11 | Changes since last visit | Missing | Returning families need to identify new or corrected observations | After publication | Opt-in local bookmark, stable IDs, revision timestamps | P2 medium, high repeat value if updates occur |
| 12 | Downloadable district summary | Extend | Schools and officials need an offline brief for meetings | Monthly or projects | Existing brief, scoped print view, dates and sources | P2 small, worthwhile after scope fixes |
| 13 | Shareable sample evidence page | Missing | Households and teachers want others to see the identical result | Per concern | Stable public sample permalink, version and correction notice, no private data | P1 medium, resolves ambiguity |
| 14 | Kannada education | Extend | Kannada speakers need native questions and explanations | Each lookup | Shared glossary, reviewed phrasing and native intent tests | P1 medium, necessary |
| 15 | Interactive maps | Extend | Residents and farmers need station locations and coverage | Occasionally | Validated coordinates and accessible table equivalent | P2 medium, retain list-first access given missing coordinates |
| 16 | Freshness indicators | Extend | Everyone needs to distinguish historical evidence from new tests | Every result | Window count, collection date, test date and publication date | P1 small, highest trust benefit |
| 17 | Government source verification | Extend | Researchers need traceable original evidence | Each citation | Source ID, original link, capture/version and transformation notes | P1 medium, high credibility value |
| 18 | Permission-based nearby lookup | Validate | Visitors benefit from nearby stations without knowing names | Occasional | Browser consent, accurate coordinates, fallback place search | P2 medium, no continuous tracking |
| 19 | Verified new alerts | Extend | Residents need meaningful changes without noisy reminders | Only when evidence changes | Publication events, deduplication, explicit opt-in, correction handling | P2 high, defer push until reliable feed |
| 20 | Reproducible full filtered research package | Missing | Researchers need all matching rows, query metadata and a machine-readable dictionary | Per analysis | Stable public API, pagination, eligibility filters, version, units and null schema | P2 medium, high research value |
| 21 | Awareness resources | Extend | Students need examples connecting fields to evidence | Lessons or first visit | Existing education and guide, reviewed examples and source links | P3 small, combine explanations rather than add destination |
| 22 | Missing-data explanations | Extend | Everyone must distinguish no test, no number, absent coordinate and read failure | Every gap | Typed response states and translated explanations | P1 small, essential |

## Decide with evidence

Start with exact place and observation scope, freshness and missing results. For a new capability, pilot confirmed laboratory intake with willing facilities. Ask households to identify where to call and what remains unknown. Stop expanding if updates cannot be maintained. Test sample permalinks by sharing between English and Kannada devices and comparing source IDs. Offer private receipts only when moderation and access checks work. Validate a reproducible extract with a student and a researcher independently obtaining the same cohort. Introduce change history only once a genuinely new observation can be distinguished from re-importing an existing record.
