# V5.02.28 acceptance report

**Release status: local candidate. Authenticated staging acceptance remains open.**

| Area | Status | Evidence and limits |
| --- | --- | --- |
| 001 BSV MA and T descriptions | PASS | Automated WebKit evaluated all four existing BSV MA descriptions for the exact line and all T descriptions for absence. Existing catalogue and source pricing data were preserved. |
| 001 Assembly, Quotation, PDF and historic snapshot replay | NOT TESTED | The source generator changed and is shared by current Assembly and Quotation actions. Signed-in commercial and PDF replay need staging. |
| 002 Workbook reconciliation, model and configuration count | PASS | Four approved workbook catalogues reconciled against the migration and rendered UI. BKP-A 5/5, BPF 3/6, BSS 12/24 and JET 3/6. |
| 002 Product rows, BSS grouping and hidden Curve slot | PASS | Automated WebKit rendered all 41 configurations and checked the same-row geometry, five fixed action slots, BSS group switching and absence of Curve. |
| 002 Sidebar and natural ordering | PASS | Uses the existing alphabetical sorter. The local regression tests exercise it and the product model projection. |
| 002 Pricelist configuration cells, blank prices and rarity setup | PASS | WebKit rendered the independent price cells and the database test executed the exact catalogue migration. |
| 002 Pricelist persistence and independent rates, costing, Assembly, Pumpset, System, Quotation, PDF, history and delivery | NOT TESTED | No signed-in staging writes or commercial end-to-end acceptance were available. The existing application workflows are wired for the four families. |
| 002 Authenticated scope and Quick Stock | PASS | Isolated PostgreSQL executed the exact migration with installed routine snapshots. Synthetic authenticated Owner and wildcard received 41, explicit BPF received 6, empty assignment received 0. Quick Stock returned the same exact slot counts. This did not use production Owner credentials. |
| 002 Exact stock receipt and invalid phase | PASS | The isolated database returned one stable configuration for repeated identical receipts, rejected BSS M and restricted BSS receipt, and retained the V5.02.27 C6 refusal. |
| 002 Full stock lifecycle | NOT TESTED | Stock Card, Stock Code, stock movements, reservations, returns, incomplete stock, cannibalisation, serial tracking and authenticated costing require integrated staging exercise. |
| 002 Existing V5.02.26/27 and BGH | PASS | The exact migration asserted old configuration counts and unchanged ACLs. Local browser regression includes SLK and CHCN search. Existing receipt-status RPC identity is fingerprint-checked. |
| 003 Series default, Supplier view and totals | PASS | WebKit exercised both groupings. Isolated PostgreSQL verified two different IDs with the same supplier name, missing supplier, missing cost, unchanged quantity basis, matching value, scoped results and cost masking. |
| 003 Live FX-independent valuation, production ledger and existing filters | NOT TESTED | Isolated fixtures used synthetic acquisition costs. Production data was queried only for schema and definition prerequisites. |
| 004 Mode selection, Search, Select All and empty selection | PASS | WebKit exercised supplier Search and Select All and a real download. Direct export tests covered All, Series, multiple Supplier selections and empty results. |
| 004 Workbook integrity, exact names, costs, subtotals and grand total | PASS | Synthetic exported workbook has four columns, separate acquisition-cost rows and unknown-cost disclosure. Numeric cells, styles, ZIP structure and values were checked independently. |
| 004 Filename and browser download | PASS | Automated WebKit verified Malaysia time and year rollover. Native Safari displayed the completed `270101 0000.xlsx` download for the midnight fixture. |
| 004 Export permissions and bounded work | PASS | Direct isolated authenticated RPC test verified anonymous denial and hidden costs, and WebKit hid export from a no-cost role. A synthetic 20,000-row workbook was generated locally in under one second. |
| 004 Production-size latency and Microsoft Excel desktop rendering | NOT TESTED | The synthetic workbook run measures local generation only. |
| Production Supabase prerequisites | PASS | Read-only preflight matched all 14 inspected definitions, the 12 V5.02.27 recorded functions, the installed V5.02.26 corrective and receipt-status migrations, existing catalogue counts, and anonymous access denial on both RPCs. |
| Matching hosted frontend and database | PENDING APPROVAL | The user owns GitHub publication. Production migration requires separate approval. |

No production stock movements or quotations were created for acceptance.

Bug 001 was verified locally with the exact forward SQL and synthetic inventory. Series, Supplier and All downloaded successfully in WebKit. Comparing the workbooks before and after showed changes only in Model cells, with row counts, quantities, values, subtotals, grand totals and styles preserved. The production database records the forward migration. Signed-in export verification on the matching frontend remains pending.
