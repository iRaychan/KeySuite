# KeySuite V5.02.02 corrective build

Baseline V5.02.01, SHA-256 `5240e34673b0be9418a21b7f800d86d743bc395ae51e8f944e4943db456681ee`. This is a local review build.

## Changelog and acceptance

| Item | Result | Evidence and remaining coverage |
| --- | --- | --- |
| 001a | NOT TESTED | Quick Selection and the three affected selectors place Velocity Limit beside Head. The selector checkbox was exercised in Chrome. A signed-in Dashboard layout check remains open. |
| 001b | PASS | Chrome fixture verified the default is checked for a new account and an off preference survives refresh. |
| 001c | NOT TESTED | Quick Selection and the selector frames share the same per-account server and browser preference. Selection and Product-mode views were exercised against a simulated account API. A live session through the Dashboard is still to be checked. |
| 001d | PASS | Engineering regression verified the 10.33 m/s formula, diameter envelope, parallel duty rejection and that the control can be disabled. Scope remains ES, ISO and HSC. |
| 002a | PASS | Saved ES settings applied in the Selection and Product-mode views in Chrome. Quick Selection uses the same selector views and settings store. |
| 002b | NOT TESTED | Account-specific save, refresh and account switching passed with a simulated API. Live Supabase sign-out and re-login remain open. |
| 002c | PASS | Reset restored the account defaults in the Chrome fixture. |
| 002d | NOT TESTED | Saved custom impeller selections are keyed by model and pole ID. A cross-model test of a custom selection after save remains open. |
| 003a | PASS | The SO Product and Price List folder links target existing pages. The scope fixture verified SO is permitted for an SO assignment and an ISO-only assignment remains restricted. |
| 003b | PASS | The local grid fixture verified 39 independent SO product IDs and eight configuration columns, blank SO prices, ISO defaults, exact zero handling and isolated order. |
| 003c | NOT TESTED | The existing Cost, Assembly and Quote routes are reachable through SO Product. Signed-in costing, surcharge and quotation generation remain open. |
| 003d | PASS | The local database verified SO catalogue, independent order, receiving and subsequent stock operations. Chrome DOM verified an empty Curve position. |
| 004a | NOT TESTED | The Stock In form reopened from Stock History in Chrome with a fixture account, preserving quantity and event ID on save. Signed-in end-to-end tests of every form remain open. A historical row whose position cannot be resolved uses the summary editor. |
| 004b | PASS | The isolated ledger verified an original reservation, serial/remark and guarded quantity/destination edits, stable event IDs, an audit entry, and rejection of edits by an unauthorized role. |
| 004c | PASS | Quantity and location correction cases passed on supported isolated movements. Linked records and physically serial-tracked batches retain their correction restrictions. Model, configuration and source-batch reassignment are outside the supported correction cases. |
| 004d | PASS | Chrome verified the History headers, separate Action column and expandable Remark with persisted fixture data. |
| 004e | NOT TESTED | Existing transaction form colours are reused and History entries use single-line columns. Narrow-screen alignment remains open. |
| 005 | PASS | The shared family registry fixture verified B, BCP and G display labels with the original keys. The affected G headings and price-list cards use the short labels. |
| 006a | PASS | A pump missing its casing accepted a cover and impeller removal using its existing incomplete-unit ID. |
| 006b | PASS | The batch retained one incomplete unit throughout multiple removals. Invalid repeat removal rolled back atomically. |
| 006c | PASS | One stock transaction created two component records linked to the same event and pump. Duplicate entries were rejected. Chrome verified that the component-row shortcut opens the intended incomplete pump, omits the already missing component and submits two selected parts together. |
| 006d | PASS | Three parts were restored separately. The pump stayed incomplete until the last repair. Available stock increased once and duplicate restoration was rejected. |
| 007a | PASS | Chrome verified solid and dotted series for Head, Efficiency, Power and NPSH in representative ES, ISO and HSC fixtures. ES 65-20 2P PDF samples were generated and Page 1 inspected on and off. |
| 007b | PASS | All four cases were exercised using the compliance gate. The ES 65-20 on/off PDF samples showed and hid the existing label respectively, and Pages 2 and 3 had identical generated markup and pixel-identical rendered output. The check only gates the pre-existing Page 1 label. |

## Reconciliation

- **Price and rarity.** The database fixture compared all pre-existing ES variant JSON and all historical ISO catalogue rows with the V5.02.01 baseline. The new migration runs no production price, rarity, quotation, stock quantity or stock relationship edits when applied. The ISO/SO grid and Dynamic Seal route regressions passed.
- **Stock.** Checked position counts, event IDs, serial history, reservation quantity, multiple component removal and individual repair using isolated fixtures. No production stock was used.
- **Hydraulics.** Engineering regressions passed for the V2.2 data, correction values, flow and head scaling, power, motor sizing and variant priority. Hydraulic source and calculation files were preserved.
- **Quotation.** Dynamic Seal quote routing passed. Full quotation, costing and authenticated role combinations are outside the local fixture coverage.
- **PDF.** Page 1 samples are in the release evidence folder. Pages 2 and 3 rendered pixel-identically between both states for the exercised ES case. Hosted PDF renderer and Telegram were not exercised.

The Supabase archive contains the new migration, verification queries and rollback instructions. Production deployment and migration require separate approval.
