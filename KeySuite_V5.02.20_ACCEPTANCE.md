# KeySuite V5.02.20 Phase 01 acceptance

Local candidate built from the V5.02.19 FULL ZIP. Browser checks used isolated fixtures in macOS Chrome and Playwright WebKit. Database regression checks used disposable PGlite instances. GitHub deployment and production Supabase were outside the scope of this phase.

| Bug | Expected result | Actual result and evidence | Status |
| --- | --- | --- | --- |
| 001 · Stock Check | Show supported base and T rows in the main table. Exclude empty phase configurations, flag actual historical stock separately, and count displayed models. | The two BFI 1-3 rows displayed totals 8 and 4, reserves 1 and 2, incomplete 1 and 0, and on hand 6 and 2. The main count was 2. Three historical units appeared separately. Removing those fixture positions while retaining the empty configuration removed the review section. The fixture also checked three-phase-only BFI, separate BHI and BSI/BSIN names, BHIN, and single-phase BRH. See `tests/verify-v50219-receive.cjs`. | PASS |
| 002 · Quick Stock Check | Show a T for three-phase BFI/BFIN and preserve quantities, separate material configurations, search and page state. | The BFI 4-4 search returned rows with 12 and 9 total. The T search returned the latter row alone. BFIN 4-4T kept its own configuration and total of 7. A repeated configuration ID did not double count. Verified model, series, material and Stock Code search, natural numerical order, existing BHI/BHIN and BSI/BSIN names, and BRH without a T row. Opened the shared popup on simulated Dashboard, Product, Selection and Quotation surfaces and verified page inputs after closing it. See `tests/verify-v50220-quick-stock.cjs`. | PASS |

| Regression | Evidence | Status |
| --- | --- | --- |
| Add Stock and Stock Code | Receiving fixture exercised series changes, retry, BFI T selection and separate SS304/SS316 configurations. Stock Code search found the original model key. BHI/BSI database fixture exercised Stock Codes. | PASS |
| Stock totals, reservations, incomplete and availability | Stock Check and popup fixtures asserted all four quantities. Local SQL tests covered reserve, incomplete, receiving, issue and physical stock separation. | PASS |
| Stock acquisition cost and valuation | BHI/BSI database regression covered exact configurations, movement history, acquisition cost and valuation. BHI/BSI WebKit regression exercised stock-cost use in Product. | PASS |
| Pricing and add-ons | BRH Chrome regression covered fixed MYR and price save. BHI/BSI stock pricing and commercial add-ons passed in WebKit. ES Dynamic Seal pricing passed in its local regression. | PASS for exercised cases |
| Quotations and saved records | Chrome and WebKit verified costing UI, historical snapshots and document print names. Local database tests verified sealed quote preservation, redaction and revisions. | PASS for exercised cases |
| Permissions and tenant isolation | Popup denies access without a stock RPC. Local SQL suites verified role and tenant boundaries for stock and saved quotations. | PASS |
| Other product families | ES Quick Stock Check output, ES/ISO/HSC selector controls and BRH commercial actions passed in their fixtures. | PASS for exercised cases |
| Full authenticated app navigation, every pricing/rarity/currency combination, all quotation history screens, native Safari and Windows, service-worker upgrade of an installed browser | Outside the local fixture coverage. The release can be exercised against your local test environment. | NOT TESTED |

Historical review is a read-only listing entry point into the existing KeyStock detail screen. Existing edit and correction rules still apply. Stored configurations, historical quantities and valuations stay in the existing ledger and reports. This phase has no schema migration or SQL rollback.

The packaging tool checks both ZIPs for corruption and compares the SHA-256 digest of every archive member. The V5.02.19 FULL plus V5.02.20 UPGRADE overlay must match the entire V5.02.20 FULL tree.
