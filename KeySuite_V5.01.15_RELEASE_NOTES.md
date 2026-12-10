# KeySuite V5.01.15 — corrective review candidate release notes

**Prepared 11 December 2026 (MYT)**  
Baseline: V5.01.14.003 FULL • Working reference: V5.01.13 FULL • Target: V5.01.15

**Not production-ready.** This build contains actual source fixes and isolated fixture tests. It is not the completed production acceptance release. 51/58 subitems have local PASS observations, 0/58 have a known implemented-scope failure, and 7/58 lack complete required qualification. 11/18 bugs have all subitems locally passing. See the companion test report for each expected/observed result and the exact remaining blockers.

## Source confirmation

- Both FULL ZIPs opened and passed archive integrity checks; V5.01.14.003 active RELEASE/runtime metadata confirms exact baseline. Standalone VERSION.txt was stale (updated to 5.01.15), as was an obsolete README header (updated without changing historical reports).
- Reference SHA-256: `9e0473578f2dbf19269b2e8f95e750c88feb1ece38fee4fc2eb27cbe66e5fd55`. Baseline SHA-256: `338f74fc43701bcf48e518ac1a8943ded837a600a80ba76a5538405781224f48`.
- Workbook `004 - KV 261209 - V1.8.xlsx` read and integrity verified: KV, KV Dimension, Material, KV Data. SHA-256 `d8ceffd64e37866d63897953c0f8986bcc304f0b40c0a32a212ba89b419249dd`. Original unchanged.
- KV V1.8 core and data plus ES hydraulic files are byte-for-byte unchanged from exact baseline; no rollback to old hydraulic data. CHC G1 selector unchanged. CR/BGF/G1 original selector comparison and KV differences documented in source-verification evidence.

## All 18 bug groups — root cause and corrective changes

| Bug / approved scope | Investigated cause and changes |
|---|---|
| 001 (a–g), Selection | Legacy wide model/action CSS, mismatched compact layout and BGF lazy/first-open opacity lifecycle. Compared supplied working/reference source, restored compact KV/CR/BGF style and stable BGF parent lifecycle. Preserve CHC G1 and ES selector layout/core, KV V1.8 hydraulic data and identity. |
| 002 (a–g), quotation descriptions | Route-specific text and capacity derived from presentation rather than actual duty, differing aliases and PDF formatting. Shared actual connection sizes/seal/HP helper, selected-duty capture, normal weight for generated item description, preserve manual and historical text. |
| 003 (a–g), System description | Capacity availability based on incomplete classification; toggle/reopen removed stored suffix; component descriptions diverged. Restored System toggle, values and suffix; consistent component text and alignment, full motor/tank formatting. |
| 004 (a–e), BOM costing | Stored consolidated comparison differed from original draft component snapshots; audit recalculated current product rarity from live data. At screenshot values one rarity 3.8% stage gives RM20,021.24, adding second gives RM20,809.92 (RM788.68 difference). Persist exact calculated component leaves with Assembly totals, use same saved trail and keep legit Individual comparison separate. Historic rows without trace snapshots stay unchanged with limitation notice. |
| 005 (a–e), partial pumpsets | Reference motor selection/geometry and actual purchased component identity conflated. Keep reference-only HP/poles and actual dimension lookup, no supplied motor charge; consistent Product/Assembly baseplate geometry and fabrication override; six approved descriptions. Broader non-ES/ISO and standalone routes pending. |
| 006 (a–b), baseplate tank | Tank size was derived without persistent override. Select S/M/L/XL/XXL, preserve selected override through save/reopen, recompute baseplate, tank, BOM once. 12px spacing. |
| 007, engine/motor wording | Standalone source descriptions carried duplicated marketing/model and coupling/baseplate wording into partial pumpset. Generate only approved supply wording; no motor model in generated customer description; retain actual identity for matching. |
| 008, supplied-component permissions | Permission validation included inferred customer-supplied pump/reference. Check actual charged/supplied components using commercial identity, specific denial for disallowed component; no permission bypass. Real authenticated staging pending. |
| 009, fixed pricing | Category enabled-source gate happened before positive Fixed MYR check. Fixed MYR takes precedence and bypasses all commercial adjustment/fuel rounding; exact decimals preserved for grouped quantity and quote. Missing/nonfixed prices still require valid enabled sources. |
| 010 (a–c), stock batch | Imported opening source was immutable and cancellation wrapper rejected opening or linked movements generically; original editor correction path insufficient. Safe eligible reversal and explicit controlled correction, preserve opening source, dependency restrictions, reason/audit, revision/replay, refresh exact available STOCK cost. Serial-tracked quantity correction remains restricted. |
| 011 (a–c), ES Brass | Catalogue did not expose two Brass variants independently. Add blank MS/GP exact variants immediately after CI / CI / SS / GP; preserve all existing amounts; independent currencies and rarity; Page 2 correct Brass material and selected seal. Full commercial route qualification pending. |
| 012 (a–c), components | Physical quantity previously conflated complete/available stock, critical definitions often had no part mapping. Reuse parts, seed missing definitions (not inventory), derive total per batch minus actual missing, track affected unit and physical normal quantity, independent spares and restorative ledger. Add independently editable Critical suboptions with actual Pricelist Link or Normal option mapping, same physical quantities and explicit zero buckets; protect existing missing/spare identity. |
| 013 (a–b), label/split | Normal option identity lacked label/prefix and replacement risked untracked reclassification. Add nullable prefix and stable label; actual verified spare-based replacement creates linked subdivision preserving lot/date/location/cost and unrelated configuration; no stock invented. |
| 014, physical panel | Duplicate presentation detached physical quantity from Critical group. Remove separate bottom panel and put linked availability in Critical area, retaining backend functionality. |
| 015 (a–b), movement | Configuration dropdown exposed verbose specs, normal movements over-required reasons/reference. Compact configuration plus actual label and exact eligibility; normal reason/reference optional, controlled actions require reason. |
| 016 (a–b), movement metadata/SN | No reliable transaction-level linked customer/invoice/serial hold and search. Customer or manual name, invoice and counted serials; preserve leading zeros and snapshots, validate serial eligibility and holds, add read-only SN Search below Stock History, supplier sage styling. Actual exact/partial multiple-result status and history fixtures passed; full authenticated real cross-brand coverage remains a staging gate. |
| 017, time frame/log | Date filter above capture form, compacted log text/missing metadata, operator UUID presented. Move filter directly above log; 15 full-width no-wrap columns, synced horizontal bars, captured display-name operator (UUID retained); old unknown values not fabricated. |
| 018 (a–e), actions/auto-fill/colors | Batch actions and changing movement reset selected input; coloring not state-driven. +/R/−/C actual batch actions, default selected batch vs FIFO, retain compatible fields and revalidate, yellow/green/light red inputs and approved C light-blue button; role/hold protection preserved. |

## Compatibility and data integrity

- Preserve historical quotes/prices/manual descriptions and stock event records. New snapshots are forward-looking; legacy absence remains unknown.
- Preserve existing brand margin rules, price sources, Individual/Assembly mode distinction, commercial identities, intentionally brandless products and quotation PDF template version 1.09.
- STOCK source uses highest eligible complete unreserved exact configuration cost; actual FIFO remains consumption method. Empty eligible set is unavailable, not zero.
- Migration is additive for metadata/definitions and replaces protected RPC helpers; no production data seeding and no new Edge Function code. Complete baseline chain is mandatory.
- One migration: `supabase/migrations/20261210144500_v50115_corrective_candidate.sql`. Staging-only procedure in migration README and verification SQL.
- Old ES narrow WebKit layout inherited; no unauthorized layout change. Historical calculation trace cannot be reconstructed reliably when old component snapshot was never stored. Legacy untracked serials are not invented. Baseline non-ES/ISO geometry/other catalogue data gaps remain.
- Known incomplete conditions: 010b serial-reconciled correction, full authenticated staging and concurrent-client/backup restoration. See test report; this is **not** a deployment instruction.

## Changed files (relative to exact baseline)

**Modified:**

- `README.md`
- `RELEASE.json`
- `VERSION.txt`
- `app.js`
- `assembly.js`
- `baseplate.js`
- `categories.js`
- `costing-audit-v50032.js`
- `engine.js`
- `index.html`
- `keystock-v100.css`
- `keystock-v100.js`
- `manifest.json`
- `manual-price-v50011.js`
- `pricelist.js`
- `pricing.js`
- `quotation-description.js`
- `release-version.js`
- `selector-bgf/index.html`
- `selector-cr/index.html`
- `selector-es/index.html`
- `selector-kv/index.html`
- `stock-source-v50088.js`
- `sw.js`
- `v42872-selector-first-open.js`

**Added:**

- `KeySuite_V5.01.15_RELEASE_NOTES.md`
- `KeySuite_V5.01.15_TEST_REPORT.md`
- `UPGRADE_V50115.md`
- `V50115_MIGRATION_README.md`
- `VERIFY_V50115.sql`
- `supabase/migrations/20261210144500_v50115_corrective_candidate.sql`
- `tests/fixtures/v50115-browser-state.json`
- `tests/v50115-corrective-browser.cjs`
- `tests/v50115-corrective-commercial.cjs`
- `tests/v50115-corrective-db.cjs`
- `tests/v50115-engine-tank-browser.cjs`
- `tests/v50115-kv-product.html`
- `tests/v50115-pdf.cjs`

**Removed:** none.


The upgrade overlay includes exactly these files. The complete project is in FULL. Original historical release documents, source and assets remain in FULL. Read UPGRADE_V50115.md before staging. All test artifacts (including observed failures or pre-adjustment results) are separate in the release evidence folder.

## Deployment

No GitHub push, no deployment, no production migration, and no actual stock or quotation changes. Packaging and archive equivalence are checked locally; this does not constitute authorization for deployment.
