# Additional water data sources audit

**Verified 7 December 2026.** Both GitHub repositories and their data were retrieved at pinned commits. The BWSSB archive contains treated sewage and tertiary-treatment plant telemetry. The potability file is a generic ML benchmark with unverified observation provenance. The dashboard now has separate archive coverage and educational benchmark views. Both use aggregate evidence from the audit.

## 1. BWSSB treated sewage

- **Public publisher:** Bangalore Water Supply and Sewerage Board, [Real Time Continuous Treated Sewerage Water Quality Monitoring Stations](https://tpro.telsys.in/tpportal/bwssb).
- **Archive:** Vivek Matthew (Vonter), [BWSSB Water Quality, commit deafe57](https://github.com/Vonter/bwssb-water-quality/tree/deafe57196b97852287642b1172729f3e6f68a9e). Inspected the [README](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/README.md), [data dictionary](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/DATA.md), [citation file](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/CITATION.cff), [license](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/LICENSE), [fetch.py](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/fetch.py), and [parse.py](https://github.com/Vonter/bwssb-water-quality/blob/deafe57196b97852287642b1172729f3e6f68a9e/parse.py).
- **Collection:** The fetcher requests a public HTML page and archives each response using a UTC scrape timestamp. The parser normalizes plant labels, converts portal readings to numeric values, drops observations without a usable timestamp, and keeps the latest scrape for each station/time/parameter key. History comes from repeated snapshots of a last-reading page. The repository does not include the original HTML snapshots at this commit. The code was inspected and was not executed.

| File | Download size | Verified structure |
|---|---:|---|
| [Wide CSV ZIP](https://raw.githubusercontent.com/Vonter/bwssb-water-quality/deafe57196b97852287642b1172729f3e6f68a9e/data/bwssb-water-quality.csv.zip) | 447,438 bytes | Single CSV, 31,651 station/timestamp rows, 14 columns. |
| [Long CSV ZIP](https://raw.githubusercontent.com/Vonter/bwssb-water-quality/deafe57196b97852287642b1172729f3e6f68a9e/data/bwssb-water-quality-long.csv.zip) | 2,330,455 bytes | Single CSV, 379,812 parameter slots, eight columns: station, timestamp, parameter, value, unit, limit_min, limit_max, scraped_at. Use this version for ingestion because it preserves original units and scrape timestamps. |
| [Wide Parquet](https://raw.githubusercontent.com/Vonter/bwssb-water-quality/deafe57196b97852287642b1172729f3e6f68a9e/data/bwssb-water-quality.parquet) and [long Parquet](https://raw.githubusercontent.com/Vonter/bwssb-water-quality/deafe57196b97852287642b1172729f3e6f68a9e/data/bwssb-water-quality-long.parquet) | 516,574 / 505,059 bytes | Both downloaded with valid beginning/end Parquet signatures. Row validation and reconciliation used the CSV representations. Parquet row contents were not decoded independently. |

**Coverage and freshness.** Source observation time is IST (UTC+05:30). Scrape time is UTC. All station timestamps parsed. Oldest observation: **5 December 2023, 15:45 IST**. Most recent archived observation: **23 July 2026, 16:30 IST**, shared by seven stations. The archive contains one station timestamp in 2023, three in 2025 and 31,647 in 2026. Recorded scrape timestamps run from 24 June to 23 July 2026, so this is sparse history rather than a continuous multiyear record. Sampled latest rows include Cubbon Park TTP BOD 1.26 mg/L, COD 12.52 mg/L and pH 6.91, and Chikka Bagur STP BOD 7.9 mg/L, COD 38.9 mg/L and pH 2.17. These are source examples, with no compliance or drinking-water conclusion.

**Stations.** Agaram, Bellandur, Chikka Bagur, Chikkabanavara, Cubbon Park TTP, Doddabele (20 and 40 MLD), Hennur TTP, Horamavu, Hulimavu, K&C Valley (60 and 150 MLD), Kadabeesanahalli, Kadugodi, KR Puram, KR Puram New, Lalbagh TTP, Madiwala, Mailasandra, Nagasandra, Nagasandra Old, Rajacanal, Rajacanal Old, Sarakki, Ulsoor, V. Valley TTP, Yelahanka TTP and Yellamalapachetty. The exact labels and capacities are in the archive. Five plants have only one observation timestamp. No station code or coordinate columns are supplied. Similar labels and capacities should stay distinct until an official crosswalk establishes identity.

| Parameter | Source unit | Blank values out of 31,651 |
|---|---|---:|
| Ammoniacal nitrogen | mg/L | 343 |
| BOD | mg/L | 2,574 |
| COD | mg/L | 4,334 |
| Colour | Hazen (`hu`) | 3,234 |
| Dissolved oxygen | mg/L | 12,535 |
| Inlet flow | Published as mg/L, unverified for flow | 28,313 |
| Outlet flow | Published as mg/L, unverified for flow | 28,312 |
| pH | pH | 27 |
| Temperature | °C | 6,349 |
| Total nitrogen | mg/L | 352 |
| Total phosphorus | mg/L | 29,112 |
| Total suspended solids | mg/L | 1,283 |

The 379,812 long slots include 116,768 blank values and 25 additional nonfinite numeric tokens. Wide and long values agreed for every key, with zero duplicate full rows or duplicate grain keys in either CSV. An additional 6,677 populated flow slots have unresolved flow units. Preserve the source tokens, retain a missing or unresolved state, and exclude these values from numeric plots or compliance calculations. The archive's published interval boundaries are metadata from the portal and are not evaluated against drinking-water thresholds.

**Licensing.** The publisher licenses the archive database under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) and identifies BWSSB as holding copyright in some individual contents. The coverage visualization attributes both parties, links to the pinned source/export and license, and displays counts rather than republishing observation rows. For a future public row-level integration, retain all notices, confirm which content rights apply, keep the dataset independent of the other monitoring data, and offer the derivative database or all reconstruction changes in reusable form under ODbL where §4.4–4.6 apply. A live dashboard is not a substitute for database access required by the license.

## 2. Experimental Water Quality Analysis

Inspected the [README](https://github.com/siddharth271101/Water-Quality-Analysis/blob/9d7e869ee82748afe0979f9ad8fbeb16ad29d53c/README.md), [CSV](https://raw.githubusercontent.com/siddharth271101/Water-Quality-Analysis/9d7e869ee82748afe0979f9ad8fbeb16ad29d53c/water_potability.csv), [38-cell notebook](https://github.com/siddharth271101/Water-Quality-Analysis/blob/9d7e869ee82748afe0979f9ad8fbeb16ad29d53c/Water_Quality_Analysis.ipynb), and [MIT license](https://github.com/siddharth271101/Water-Quality-Analysis/blob/9d7e869ee82748afe0979f9ad8fbeb16ad29d53c/LICENSE). The README traces the file to [Aditya Kadiwal’s Water Quality listing on Kaggle](https://www.kaggle.com/datasets/adityakadiwal/water-potability). The Kaggle listing opened, but the attempted direct Kaggle metadata and archive endpoints returned 404. The catalog's CC0 designation is corroborated by [public listing metadata](https://nichedb.dev/i/752354758), with no independent byte-for-byte comparison with Kaggle. The project’s MIT license is a separate software license. Only original audit statistics and model scores are used in EcoGene Watch, with attribution links.

The GitHub CSV is 525,187 bytes with **3,276 rows**, 10 columns, and zero exact duplicates after both text comparison and numeric parsing. It contains 1,998 label-0 rows and 1,278 label-1 rows. There are 2,011 complete rows. Nine columns parse as floats when present. `Potability` is a binary integer target. The README assigns the following units:

| Field | Unit or type | Missing |
|---|---|---:|
| ph | pH | 491 |
| Hardness | mg/L | 0 |
| Solids | ppm TDS | 0 |
| Chloramines | ppm | 0 |
| Sulfate | mg/L | 781 |
| Conductivity | µS/cm | 0 |
| Organic_carbon | ppm | 0 |
| Trihalomethanes | µg/L | 162 |
| Turbidity | NTU | 0 |
| Potability | binary target, 0/1 | 0 |

The CSV has no station identifiers, dates, coordinates, geography, sample method, authority or independently verifiable label provenance. The notebook reads this CSV for analysis and classification, and the README describes SMOTE for training balance. That workflow does not establish how the original samples were collected or labeled. Treat the rows as provenance-unverified experimental data. No training notebook code or ML rows were imported into the application.

**Dashboard benchmark.** An independent Gaussian naïve Bayes experiment was computed from the pinned file. It used a stratified 80/20 split, shuffling class 0 then class 1 with Python `random.Random(42)` and using the first `round(class_size × 0.20)` rows from each class for evaluation. Missing feature values were imputed with medians computed from the 2,620 training rows. The model used training class frequencies and population variances, and evaluated 656 held-out rows. No SMOTE, model selection on holdout rows, or external validation was used. Matrix order is true 0/1 by predicted 0/1.

| Method | Confusion matrix | Accuracy | Label 1 recall |
|---|---|---:|---:|
| Gaussian naïve Bayes | `[[349, 51], [207, 49]]` | 60.7% | 19.1% |
| Majority class baseline | `[[400, 0], [256, 0]]` | 61.0% | 0.0% |

The model scored lower on accuracy than predicting the majority class. Its results are suitable for a classroom illustration of class imbalance and recall. They cannot establish safety of real water.

## 3. Supabase integration assessment

| Category | Existing storage | Decision |
|---|---|---|
| Groundwater quality | `water_quality_samples`, `water_quality_parameters`, `locations` | Keep the existing CGWB chemistry archive in this relational path. |
| Groundwater level | `groundwater_level_observations` | Retain this separation. Neither additional source reports groundwater level. |
| Drinking-water testing | Existing government, sample and laboratory tables | These drive official sample counts and classification. Neither new source is appropriate for this path. |
| Treated sewage | No dedicated fact table or distinct existing source category for timestamped plant readings | Keep the dashboard view limited to archive coverage. The existing sample schema is date-oriented and generic readings feed water-quality analytics. The existing location and sync history tables could support future integration, with separate timestamped telemetry storage and a license-specific export. |
| Experimental ML | No dedicated existing experiment data store | Publish the experiment comparison only. No raw ML rows flow into government analytics. |

**Recommended BWSSB persistence contract.** Use source repository and pinned commit, original archive filename and its SHA-256, publisher, source plant label, observation timestamp with IST offset, original scraped timestamp, parameter, original value text and unit, parsed finite value, source limits, import timestamp and license URI. Leave coordinates null until verified. Use a uniqueness constraint on dataset/plant/observation time/parameter and leave previous versions intact. Record a revised published value as a version with a later scrape and compare it explicitly before exposing it. Do not duplicate raw observations into existing drinking-water or groundwater tables. The long archive SHA-256 is `d956a944d492dbc5f2a42360799ca745d60b6913ad9220123d954a4f8fa168ba`.

**Writes and exclusions.** Zero source rows imported. All 379,812 BWSSB parameter slots and all 3,276 experimental rows were excluded from current Supabase tables. BWSSB live ingestion remains contingent on an isolated telemetry store and verified rights for the intended row-level publication. Supabase insertion verification is inapplicable for this audit because no writes or migrations were performed.

## 4. Dashboard and verification

`AdditionalWaterDataAudit.jsx` renders the BWSSB coverage and experimental model comparisons as separate dashboard sections. The counts and benchmark results are pinned snapshot summaries. The dashboard does not request either third-party data source at runtime.

- The live BWSSB portal page showed newer readings dated 4 December 2026, confirming that the July archive is historical. No live portal readings were imported or mixed into the GitHub snapshot.
- `npm test` passed all 43 tests. Lint and the Next.js production build completed successfully.
- A local production HTTP request returned 200. The response contained both new section titles, the BWSSB observation count, both model scores, and the ODbL link. Browser layout was not inspected.
- Read-only Supabase verification returned 5 DPCC rows, 120 groundwater level rows, 120 CGWB chemistry samples, 34 JJM laboratory directory rows, and zero BWSSB or potability rows in the official sample table.
