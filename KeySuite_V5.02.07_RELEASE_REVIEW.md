# KeySuite V5.02.07 Phase 02

This local review build uses the supplied V5.02.06 FULL archive with SHA-256 `abbddb80e22a5477ea9d8bd78777a305ac327f3b35d008068e2fca571342be9e`. Release status remains `production_ready: false`.

## Bug 001 — Safari selector viewport — BLOCKED

The supplied Safari images show that the outer navigation and material controls retain their scale while the embedded document grows and crops its right edge. The actual intermittent failure did not recur in the isolated V5.02.06 Safari run. Its exact trigger and the historical source change responsible on the live route remain unconfirmed.

### What the comparison established

- V5.01.17, V5.02.04, V5.02.05 and V5.02.06 have byte-identical shared first-open logic, host sizing CSS and child sizing CSS. The C6 document gained the Velocity Limit stylesheet between V5.01.17 and V5.02.04 and is byte-identical across V5.02.04–06. That stylesheet also has a few C6-relevant result and duty-row rules. The comparison does not establish a connection between those rules and the zoom symptom.
- V5.01.17's native Safari trace at 75% demonstrated that correct iframe and child viewport widths of 1,600 CSS px can coexist with a 1,973 px main grid and 2,133 px scroll width. In the approved V5.01.17 build all four measured 1,600 CSS px. The current symptom is consistent with that class of layout mismatch. The trace does not identify the trigger of the later C6 issue.
- Phase 01 guarded the Quick Selection message by path, document readiness, a parent ready marker and nonzero width. The marker itself verified only the URL and document load in the native path. The parent check could therefore succeed while the child grid remained wider than the iframe. Changing generations navigates the same iframe to a fresh document and triggers another layout pass. This explains how switching can clear stale geometry, but the recovery sequence could not be reproduced on the reported live route.
- The normal native path contains no browser-zoom conversion or active CSS transform. The CSS `zoom:normal` rule remains. The legacy BSW first-visible recovery is a separate branch.

### Correction and measurements

The existing responsive parent retains width authority through inline-size containment on the shared Selection iframes. The first-open controller checks for a measurable parent before prewarming and validates the loaded child viewport. For shared responsive grids it also checks the actual main box before first reveal in Safari. Frame loads, size changes and page transitions request a fresh check. The child grid observer only schedules a check while first-open readiness is pending.

| Native Safari 27.0.1 isolated fixture | Host / iframe / viewport / scroll / main | CSS zoom / transform | Cost, PDF, Assembly, Quote right edges |
|---|---|---|---|
| V5.02.06, C6 first | 1269 / 1269 / 1269 / 1269 / 1269 px | 1 / none | 917, 1025, 1133, 1241 px |
| V5.02.07, C6 first | 1269 / 1269 / 1269 / 1269 / 1269 px | 1 / none | 917, 1025, 1133, 1241 px |

Each native run used fresh fixture markup, the real CHC child and generation switcher, and the real Dashboard model-selection message for CHC 20-30. The sheet shows normal geometry at the tested zoom, where the baseline also worked. Native logs include C4 to C6, C6 to C4, other series, and destination URL observations. Chrome passed shared selector geometry checks across 1,150, 1,450 and 1,600 CSS px outer widths.

Acceptance still needs an authenticated Safari session through the full Dashboard and Selection menu, repeated reload/open attempts at the affected zoom settings and monitor widths, and a separate Edge run. The supplied Safari screenshots show the reported failure and the intended normal layout. The OS window capture could not save a candidate Safari screenshot. Evidence includes the native measurements and a Chrome screenshot of the selected fixture.

## Bug 002 — Quotation History Delete — PASS in isolated browser tests

Delete remains the same size during `3s → 2s → 1s`. One continuous hold opens a confirmation carrying the selected quotation reference. Cancellation before completion, or cancellation of the popup, leaves the row intact. Confirmation compares the original row ID, reference and account, applies the existing permission gate, and calls the existing secured deletion workflow once. The PDF and Open controls stay in their existing right-aligned group. Overflow is handled by the existing scrollable table.

| Acceptance check | Result |
|---|---|
| Single click and early release before 1s, after 1s and after 2s | PASS |
| Pointer exit and window blur | PASS |
| Completed hold, exact reference, Cancel | PASS |
| Revoked UI authority and backend rejection message | PASS using isolated fixture authority and rejection |
| Confirm, duplicate confirm, exact record, and retention of other row | PASS |
| PDF and Open handoffs | PASS using fixture spies |
| Stable Delete geometry and single-row actions at narrow width | PASS |
| Touch movement cancels, touch hold opens the popup | PASS with browser touch input emulation |
| Physical trackpad, touch device and authenticated staging deletion | NOT TESTED |

## Reconciliation

The package diff is limited to the files listed in `MODIFIED_FILES_V50207.txt`. All baseline engineering assets and child selector documents, prices, rarity, inventory, SQL and role code compare byte for byte. The existing quotation deletion RPC client and quotation save, open and PDF functions are unchanged. The isolated test replaces only the deletion response and the Open/PDF destinations with test doubles. No live records were used.

## Upgrade

1. Keep a backup of the installed V5.02.06 application files.
2. Use FULL as a complete local review build, or extract UPGRADE over the exact V5.02.06 FULL directory with the same relative paths.
3. Reopen the local application and check that it reports V5.02.07. The service worker uses a new release cache.
4. To roll back locally, restore the V5.02.06 backup. This release adds no database migration or seed.
