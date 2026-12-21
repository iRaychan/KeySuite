# KeySuite V5.02.17 package — Phase 003 Bugs 002 and 003 verification

Baseline: V5.02.16 package, GitHub main commit `ff882d12de774728f094503c783bb123d75e1547`.

| Acceptance item | Status | Evidence |
| --- | --- | --- |
| Production catalogue and existing records | PASS | Read-only Supabase inspection confirmed exact BHI counts of 35/41 and BSI/BSIN counts of 46/53 each. Zero BHI/BSI stock configurations, item mappings, series mappings or active linked groups existed at inspection. |
| Dropdown Management and Add Stock | PASS | Local WebKit exercised each material/phase link, upper selection and row inheritance, and confirmed the form has no receiving seal or elastomer controls. |
| Receiving and invalid combinations | PASS | Synthetic PostgreSQL ledger received BHI, BSI and BSIN without seal inputs, and rejected a seal code, cross-material link, phase mismatch and invalid SKU. |
| Stock Check, Quick Stock Check and Product identity | PASS | Synthetic PostgreSQL and WebKit tests verified exact SKU/variant resolution, distinct Normal configurations and the shared availability sequence 10 → 9 across commercial choices. |
| Reservation, Stock Out, Stock History | PASS | Synthetic ledger reserved one unit, fulfilled it, recorded the physical BSI:3Ph snapshot and left BSIN and BHI quantities intact. |
| Opening Balance creation and historical opening correction | NOT TESTED | Current KeyStock marks opening balances as historical. Direct opening-record tests were outside the exercised fixture cases. |
| Stock Correction and Normal Group reconfiguration | PASS | Synthetic ledger corrected a BHI count without rewriting its original receipt, then reconfigured one unit using a Normal option. Both configurations retained BHI:3Ph. |
| Missing Parts, Repair and Stock Code end to end | NOT TESTED | Existing paths retain configuration IDs and SKU keys. No workflows in this category were exercised by this release fixture. |
| Acquisition cost and Stock Summary valuation | PASS | The synthetic SQL source returned original cost and quantity. Browser costing used the same acquisition cost for each commercial selection and applied the configured top-up only to selling price. Stock Summary valued the physical lots once. |
| Commercial top-ups, descriptions and Costing Audit inputs | PASS | Local WebKit verified the BHI audit and quote payloads plus BSI quotation pricing and descriptions for all four example selections. |
| Historical save and reopen | NOT TESTED | Full save/reopen acceptance remains pending. The isolated pre-existing BHI archive test passed private evidence retention, archived price protection and costing read permission. |
| BFI and other catalogue series | PASS | Synthetic SQL compared the complete non-BHI/BSI catalogue before and after migration. The saved BFI mapping rendered correctly in WebKit. |
| Production prices, rarity, movements and valuation | NOT TESTED | Development made zero production writes. Post-migration reconciliation remains pending. |
| Void safeguards and independent non-serialised Stock Out fix | PASS | Existing isolated SQL fixture passed the installed Phase 002 behavior and the optional independent trace-number correction. The optional correction is carried byte-for-byte. Production still had the original Phase 002 function at inspection. |
| Migration guards and isolation | PASS | Synthetic migration rejected pre-existing legacy stock. Tests confirmed exact validation and tenant isolation. The SQL verifies unchanged function permissions, owner and security settings inside the transaction. |
| Authenticated hosted acceptance and before-use rollback rehearsal | NOT TESTED | Reserved for separately approved testing. |
