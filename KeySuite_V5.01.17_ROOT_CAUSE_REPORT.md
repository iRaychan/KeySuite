# Phase 003 — root-cause investigation

## Baseline and boundaries

The user-supplied FULL ZIP was readable, passed a ZIP integrity test, and matched the previously supplied V5.01.16 release byte-for-byte (SHA-256 in release notes). The candidate is an isolated extraction. No live database or website was used. Product Curve-specific files, hydraulic data/core files and pricing/commercial calculations are protected from changes.

## 001a–e — Safari native zoom

### Confirmed source mechanism

* The top-level application's invisible login/loading view and `.page{display:none}` meant BGF/CR/KV/CHC iframe documents were initialized in a zero-width parent. BFI/ES/ISO were also initialized eagerly; HSC's source is mounted later. BSW has a separate longer-standing first-visible recovery path. The baseline Phase 002 parent CSS specified width 100% plus inline-size containment but could not create a measurable viewport inside a hidden ancestor.
* In the loaded `v42872-selector-first-open.js`, BGF/CR/KV used a one-frame resize/child inline style reset. CHC had independently triggered generation selection and a Safari visible-navigation reload, seven scheduled attempts, repeated pixel width writes from `getBoundingClientRect()`, percent-width restoration, child resets and opacity changes. This is direct source evidence of the second resize/reveal behavior. Width/transform/zoom mutations were unnecessary once the viewport was truly initialized.
* BGF/CR/KV child styles set CSS zoom to 1 in Safari and contained desktop maximum widths; the shared selector stylesheet enforced 1480px main / 1220px brand caps. CSS zoom 1 does not itself set browser zoom to 100%, but clearing an inline property does not correct a child document's already inconsistent intrinsic viewport. Inspection found no active browser-zoom division formula or visualViewport zoom-compensation calculation in the affected first-open path; the DPR and measured width were only sent as informational postMessage data. There was no persistent user-facing zoom preference to reset.
* Native Safari reproduced a mixed-coordinate error: at 75% (DPR 1.5 vs 2.0 at 100%), the 1600px visible BGF/CR/KV iframe reported a **2133px** content scroll width (1600 ÷ .75), a **1973px** main box (1480 ÷ .75), and action buttons extending to 1880px. This is browser initialization/scaling evidence, not a conjectured application DPR formula. Once correctly mounted, the same dimensions agree at 1600px, with Quote right edge 1572px. A browser-internal WebKit bug location is not claimed.
* C4/C6 at 75% had 1480px main within 1600px host, deliberate repeated navigation and delayed correction; baseline native C4 had two source mutations and C6 four by their first checks. The corrected generation transition has one URL navigation per requested generation; no extra timed reload. Playwright Safari-UA baseline measured `0px` hidden pages/frames; candidate measured nonzero equal host width. See raw native and Playwright logs.

### Native Safari side-by-side evidence (75%, same window; CSS pixels)

| Selector | Baseline host / main / scroll | Candidate host / main / scroll | Outcome |
|---|---|---|---|
| BGF | 1600 / 1973 / 2133 | 1600 / 1600 / 1600 | PASS |
| CR | 1600 / 1973 / 2133 | 1600 / 1600 / 1600 | PASS |
| KV | 1600 / 1973 / 2133 | 1600 / 1600 / 1600 | PASS |
| CHC C4 | 1600 / 1480 / 1600 | 1600 / 1600 / 1600 | PASS |
| CHC C6 | 1600 / 1480 / 1600 | 1600 / 1600 / 1600 | PASS |
| BFI | 1601 / 1627 / 2134 | 1601 / 1220 / 1601 | PASS |
| ES | 1601 / 1457 / 2134 | 1601 / 1093 / 1601 | PASS |
| ISO | 1601 / 1457 / 2134 | 1601 / 1093 / 1601 | PASS |
| HSC | 1601 / 1093 / 1601 | unchanged | PASS |
| BSW | 1601 / 1480 / 1601 | unchanged | PASS |

BFI, ES and ISO were reported working by the user; the isolated native comparison nevertheless reproduced the same scaling error for these eagerly mounted frames. Their geometry and engineering assets were preserved while the shared parent initialization was extended. BFI at native 125% also reproduced 13px of Quote-button clipping when the iframe was ~849px; its existing action row now wraps *as a unit* below the logo/title at narrow widths, preserving a single horizontal button row. This is limited to the BFI Selection view and does not alter its Product Curve.

### Implementation

`index.html`, `auth.js`, `v42872-selector-first-open.js`, `phase002-v50116.css`: affected eager sources start blank and prewarm after the visible application view (preserving Dashboard Quick Selection access); inactive selector sections maintain their native width while taking zero vertical space and remaining noninteractive. Native iframe percentage sizing, no transforms, browser zoom settings, or continuously polling resize loops. CHC existing generation setter is the single source selector and publishes readiness on actual load. Existing BSW handling and HSC mount preserved.

`selector-layout-v50116.css` and BGF/CR/KV/C4/C6 `index.html`: the new screen-only geometry is scoped to a document attribute set exclusively when not in Product mode. Remove the artificial desktop limit from Selection, allow native layout, keep four actions on one row at supported widths. `selector-bfi/index.html`: narrow, Selection-only action fitting, no changed hydraulic or Product code. No Product → Curve template or engineering data changed.

## 002a–c — Display Capacity @

The V5.01.16 `phase002-v50116.css` overrode the original flex-centering of the 42px @ box with `display:block!important`. The box itself aligned but its glyph sat near the top. System and Pumpset share the same `#assemblyCapacityRow`; Quotation's generated row uses the same separator class. Restore inline-flex, center both axes, reserve consistent 24px width, use label font 13px and unit line-height. Actual Range geometry verified that glyph, separator, every field and both labels have the same vertical center in Chrome and WebKit. No JS commercial calculation changed.

## 003a — Independent spare stock

`missing_components_v105` requires an incomplete-unit and removal-event FK; it can only represent a removed component and its retained donor availability, not a purchased loose part. Creating fake incomplete units or increasing pump quantities would corrupt inventory. Preserve the old structure; add independent purchased receipts and a separate audited movement ledger with tenant-composite FKs. Reuse existing part definitions, group/option mappings, models, suppliers, locations, permissions, request deduplication, advisory tenant lock, and `restore_part_v105` for actual restoration. Old donor availability now subtracts independent sales/adjustments; old restore/normal-replace paths are also guarded against excess consumption. Each new repair records source, destination missing item/unit/lot, exact specifications and quantity before/after; complete pump count increments only after all outstanding components for the unit are restored. Existing cost visibility applies to receipt and audit rows; retained donor cost is not invented from pump landed cost.

## 004a — Permanent numbers

The legacy selector combined date, truncated lot UUID and available quantity in its display text. A position is not a receipt identity: transfer/reconfiguration can split one lot into several positions. The new number belongs to the **lot**, while the selected option retains the original position ID so all pre-existing transactions are unchanged.

Number scope is one sequence per company per actual receipt date, shared between pump and purchased spare receipts, consistent with the tenant-scoped KeyStock ledger. Historical opening lots have no `received_on`; use their existing Kuala Lumpur opening `fifo_at` date. Backfill under an insert-blocking lot lock by company, batch date, creation/FIFO timestamp, full UUID; skip assigned rows. A primary-key sequence row with atomic `INSERT ON CONFLICT DO UPDATE` serializes allocation. Lot insert trigger assigns a permanent number, update trigger disallows renumbering; spare receipts allocate from the same sequence in the transaction. Sequence counters are not decremented by cancellation/deletion and remain during rollback. Date correction changes date field only. Overflow at 999 and dates outside 2000–2099 fail explicitly rather than creating duplicates.

## Changed-file mapping

* 001: `index.html`, `auth.js`, `phase002-v50116.css`, `v42872-selector-first-open.js`, `selector-layout-v50116.css`, six Selection HTML files.
* 002: `phase002-v50116.css` only (runtime commercial logic untouched).
* 003/004: `keystock-v100.js`, `keystock-v100.css`, one additive migration, verification and guarded rollback SQL.
* Release: `VERSION.txt`, `release-version.js`, `RELEASE.json`, `manifest.json`, `sw.js`, outer cache-key references, tests and documentation.

See the package verification manifest for the exact changed paths and hashes. Browser/platform results and remaining acceptance limitations are in the regression report.
