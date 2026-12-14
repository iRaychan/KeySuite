# KeySuite V5.02.04 corrective release

Built from the supplied V5.02.03 FULL archive, which matched the workspace release byte for byte. Baseline SHA-256: `dddf948818af23b65e991a02f08151d8765b33af4891fc4572aa3ecf26523ae9`.

## Changelog

- **001 · KeyStock Stock Check.** A batch date is highlighted in light yellow when the batch has a nonblank remark. It opens a keyboard-accessible dialog showing the full remark from that specific receiving lot or legacy opening batch. The date retains its existing column and sort order. The dialog reads the existing authorized stock response.
- **002 · Pumpset descriptions.** Generated descriptions put the motor and selected mounting components after the pump model, followed by suction/discharge and material. The Assembly formatter serves curve quote and manual BOM flows. ES manual-price fallbacks use the same ordering. Explicit Tyre Coupling uses its own wording. The existing motor formatting and manual quotation text rules still apply.
- Updated the application version and cache keys for changed frontend assets.

## Acceptance · 001

| Status | Evidence |
| --- | --- |
| PASS | Chromium fixture verified yellow and plain dates, two batch-specific remarks, multiline text, literal angle brackets, Escape, Close and focus return. |
| PASS | Exact nine headers, equal row heights, all four action labels, reversal of the displayed batch order, and unchanged batch quantity and cost. |
| PASS | Stock Out shortcut opened the movement form and offered the original position in manual batch mode. Viewing remarks and opening the form sent no stock-write requests. |
| NOT TESTED | Independent end-to-end submission through the Stock In, Reserve and Cannibalise shortcuts in this specific scenario. Prior Stock History, Cannibalise and Reservation browser regressions passed. |

## Acceptance · 002

| Status | Evidence |
| --- | --- |
| PASS | ES 50-26G matched the approved order line for line. Local tests compared the shared manual-BOM formatter with the direct curve Pumpset quote entry point using the same component fixture. |
| PASS | Six partial configurations and the engine-only customer-pump case kept their applicable lines. Bare shaft omitted driver/mounting lines. Flexible and explicitly selected Tyre Coupling wording were checked. |
| PASS | Chromium verified the generated and manual descriptions through serialization and reopening, and matched the Quotation PDF schedule text including capacity. Keylargo and TESK fixture layouts and Display Header/Capacity combinations passed. A sealed historical quotation retained its description, original PDF preview, price and engineering snapshot. |
| NOT TESTED | Full Selector and Product Curve screen-to-quotation runs with live pricing, and end-to-end coverage of every pump series and configurations. Both ES screen routes dispatch to the same code. |

## Regression and reconciliation

| Area | Status | Evidence |
| --- | --- | --- |
| Price and rarity | PASS | Representative commercial fixture, ISO/SO price grids and ES catalogue checks passed. Price, rarity and catalogue source files were carried forward unchanged. |
| Stock | PASS | Isolated database fixture reconciled reservation quantities, receipt/correction quantities, reassignment, retained-spare movement and rollback. Browser fixtures passed the prior Stock History, Reservations and component shortcut checks. Production data was outside local verification. |
| Hydraulics | PASS | ES engineering checks passed for curve data, independent exponents, conversions, efficiency/power, motor rules, variant rankings and parallel duties. Hydraulic code and data were carried forward unchanged. |
| Quotation and historical records | PASS | Local browser quotation and print regressions confirmed the new sequence and preserved manual and sealed historical text. |
| Earlier regression assertions | FAIL (baseline) | The old tank-text assertion expects uppercase JKKP but receives lowercase on both builds. The V4.29.22 coupling-selection fixture expects a 60 mm motor bush maximum but receives 65 mm on both builds. Neither failure is in the corrected paths. |
| Prior Bug 004d | NOT TESTED | General Stock History transaction reassignment is still outstanding and remains outside this release. |
| Production and WebKit | NOT TESTED | Local JavaScript, Chromium and isolated database fixtures were used. This release is packaged for local review. |

## Modified files

- Stock Check interface: `keystock-v100.js`, `keystock-v100.css`
- Pumpset Assembly, quotation description and ES quote routing: `assembly.js`, `quotation-description.js`, `app.js`
- Version and browser cache: `RELEASE.json`, `release-version.js`, `manifest.json`, `index.html`, `sw.js`
- Regression coverage: `tests/v50117-stock-browser.cjs`, `tests/v50116-pdf.cjs`, `tests/v50115-corrective-commercial.cjs`
- Release notes: this report

The release uses the existing stock API and quotation data model. V5.02.04 requires no Supabase migration or rollback script.

## Evidence

The companion evidence archive contains the two supplied before screenshots, the local Stock Check date and dialog screenshots, the ES 50-26G Quotation screenshot, and sample PDFs from the quotation regression fixtures. Local screenshots use fixture data.
