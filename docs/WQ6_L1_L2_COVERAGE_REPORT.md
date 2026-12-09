# WQ6, L1 and L2 coverage

| Source | Verified records | Districts | Dates and gaps | Status |
| --- | ---: | ---: | --- | --- |
| WQ6/L1 | 31 hosted aggregate rows | 31 Karnataka districts | All 31 lack testing dates. Source report timed out in the preceding check. | Historical aggregate. Earlier district totals disagreed with the statewide workbook on seven of 16 parameters. |
| L2 district report | 31 bundled aggregate rows | 31 Karnataka districts | FY 2026–27 capture dated 9 December 2026. | 216,150 tests reported statewide. Aggregate counts are not individual samples. |
| L2 linked samples | 1,991 distinct hosted sample IDs | One district, Yadgir | Tested 1 April–7 December 2026. Six blocks, 252 distinct block/panchayat/village combinations. No missing stored testing dates or locations. | 26,789 parameter rows, including 18,977 numeric values. |

The saved Yadgir page replay verified 1,992 samples including one already stored under a different source identity. Two tested lists failed reconciliation and contributed only independently reconciled contaminated lists. Statewide L2 sample coverage remains incomplete. Sources and acquisition history are in the [extraction report](WQMIS_DATA_EXTRACTION_REPORT.md).

Read-only follow-up confirmed 31 distinct WQ6 source IDs and 1,991 distinct L2 sample IDs. The records retain their source identifiers. L1 is the portal's contaminant-wise WQ6 report, not an additional count to add to WQ6. Source totals and periods cannot be newly reconciled while the WQ6 endpoint is unavailable.

## Hosted district coverage

Read-only query on 9 December 2026. WQ6 rows are district aggregates. L2 counts cover records whose source identifier begins `l2:`; zero means no such stored rows were found, and does not represent a government report total. District labels are the original WQ6 labels.

| District | WQ6 aggregate rows | L2-linked samples |
| --- | ---: | ---: |
| Bagalkote | 1 | 0 |
| Ballari | 1 | 0 |
| Belagavi | 1 | 0 |
| BENGALURU RURAL | 1 | 0 |
| Bengaluru Urban | 1 | 0 |
| Bidar | 1 | 0 |
| CHAMARAJANAGARA | 1 | 0 |
| Chikkaballapura | 1 | 0 |
| CHIKKAMAGALURU | 1 | 0 |
| Chitradurga | 1 | 0 |
| Dakshina Kannada | 1 | 0 |
| Davangere | 1 | 0 |
| Dharwad | 1 | 0 |
| Gadag | 1 | 0 |
| Hassan | 1 | 0 |
| Haveri | 1 | 0 |
| Kalaburagi | 1 | 0 |
| Kodagu | 1 | 0 |
| Kolar | 1 | 0 |
| Koppal | 1 | 0 |
| Mandya | 1 | 0 |
| Mysuru | 1 | 0 |
| Raichur | 1 | 0 |
| RAMANAGARA | 1 | 0 |
| Shivamogga | 1 | 0 |
| TUMAKURU | 1 | 0 |
| Udupi | 1 | 0 |
| Uttara Kannada | 1 | 0 |
| Vijayanagar | 1 | 0 |
| VIJAYAPURA | 1 | 0 |
| Yadgir | 1 | 1,991 |

Yadgir L2-linked rows span six blocks and 252 block/panchayat/village combinations. The previously observed 1,992 sample result includes one sample stored under a different source identity.

| Yadgir block | Hosted L2-linked rows |
| --- | ---: |
| Gurumitkal | 6 |
| Hunasagi | 310 |
| Shahapur | 439 |
| Shorapur | 25 |
| Wadagera | 534 |
| Yadgir | 677 |

Each L2-linked row has a distinct sample ID and a testing date. This is stored coverage, not proof that each block's complete source list is present.

The latest read-only source request to WQ6/L1 timed out. The L2 report page returned HTTP 200. A hosted query across all locations found 1,991 L2-prefixed records in Yadgir, no missing linked locations or testing dates, and no duplicate sample IDs within that set. Other districts have WQMIS samples with other source identities; their presence must not be counted as verified L2-linked coverage.

The household collector was rerun against a temporary copy of the Yadgir checkpoints without its import option. It exited with status 1 because the tested lists reported 219 against the saved 220 for Gurumitkal and 838 against 840 for Shorapur. It retained only the separately reconciled contaminated lists for those blocks, yielding 1,992 records across all six blocks. This is a partial replay and does not establish current statewide source totals or complete block coverage. No hosted rows were written.
