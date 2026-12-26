# V5.02.24 targeted regression

| Check | Status | Result |
|---|---|---|
| BFI, BHI/BSI and BRH Quick Stock behavior | PASS | Existing V5.02.20 WebKit fixture passed phase naming, quantities, deduplication, product search, sorting, permission and page state. |
| Dedicated BFI, BFI-A, BHI, BSI, BRH and DP product modules | PASS | Compared each dedicated runtime module with the V5.02.23 archive. Byte contents match. Shared pricing algorithms were kept and BDX uses a separate dispatch. |
| Legacy BFI-A browser fixture | FAIL (baseline) | Both releases render zero rows in its fixture at the same old assertion expecting five. Left as an inherited fixture issue. |
| Legacy BRH browser fixture | FAIL (baseline) | Both releases time out at the check expecting a disabled Curve control. V5.02.23 removed unavailable Curve buttons. |
| V5.00.47 family-list snapshot | FAIL (baseline) | The fixture assumes a narrower product registry and also fails on the V5.02.23 baseline. |
| BHI/BSI ledger fixture | BLOCKED | The authoritative baseline omits the historical `tests/v50051-db.cjs` helper. |
| BFI-A, BHI, BSI, BRH and DP live commercial and inventory end-to-end | NOT TESTED | No live writes. Dedicated full-stack signed-in smoke coverage is outstanding. |
| Pages staging build | PASS | Local staging emitted 481 website files and checked 753 existing local references. The build reported 72 inherited unresolved literals. |
| Supabase database | PASS | Applied, verified, rolled back and reapplied in PGlite using captured V5.02.23 stored functions and controlled table/permission fixtures. Verified rollback refuses after BDX data exists. |
| Production | PENDING APPROVAL | Production deployment and migration were outside the release scope. |

The BDX browser fixture used real Product markup, action layout, pricing and audit rendering, with controlled account, stock, persistence and transfer responses. End-to-end operations on a signed-in KeySuite environment were not part of that fixture.
