# V5.02.15 Phase 01 local acceptance

Baseline: final V5.02.14 Phase 02 Option A FULL archive. Source: BHI worksheet B4:I44, with Column B authoritative. Tests used local PGlite and WebKit fixtures with synthetic data.

| Check | Result | Evidence and limits |
|---|---|---|
| BHI catalogue and BSI seal expansion | PASS | BHI has 41 models, 35 single-phase SKUs, 41 three-phase SKUs, eight model groups and nine exact seal choices. The BSI extension adds five choices and preserves the legacy Carbon / SiC + EPDM option and its adjustment. |
| BHI Product, Price List and commercial controls | PASS | WebKit fixture opened Product and Price List, checked filters, Stock identity, Cost and Quote action. PGlite fixtures checked selected scope, tenant price isolation, exact receipt and quotation pairing, private audit retrieval, and both before-use rollbacks. Existing BSI/BFI stock catalogue entries passed through. |
| Bug 002 quotation fabrication | PASS | Invalid reversed range blocked before the fixture RPC. Save, reopen, clipboard copy/paste and revision kept the normalized value. The quotation renderer produced the expected single and range wording and a parseable two-page PDF in WebKit. |
| Bug 003 Today | PASS | Focused test verified Today first/default, other period choices, and the UTC-to-Malaysia midnight boundary. Existing persisted selections now begin with the new Today default and retain new choices afterward. |
| Bug 004 stock void | PASS | Isolated database fixture covered physical serials, original batch and cost, Stock Out, Stock In, transfer, reservation, unauthorized staff, wrong tenant, revision conflict, insufficient stock, dependent movements, repeated requests, audit, and rollback guards. The WebKit fixture passed the three-second hold, short release, canceled confirmation, single accepted request, audit display and lifetime totals. |
| Bug 004 boundaries | DOCUMENTED | Multi-row requests, movements with dependent activity, and component/spare/repair movements without a verified complete inverse are refused. The original event and reversal remain in Stock History; neither is shown as an active movement. The endpoint uses the existing company advisory lock. True concurrent sessions and hosted Stock History remain untested. |
| Production/hosted acceptance | NOT TESTED | No production or staging changes were made. Actual signed-in users and write paths, native Safari print UI, legacy production movement samples, and deployment remain separate approval gates. |
| Package integrity | PASS | The release builder checks both ZIPs and verifies a byte-for-byte UPGRADE overlay on the approved V5.02.14 FULL baseline. |

Rerun local fixtures in `tests/`: `verify-bhi-catalogue.cjs`, `verify-bhi-browser.cjs`, `verify-quotation-fabrication.cjs`, `verify-stock-movement-void.cjs`, and `verify-stock-movement-void-browser.cjs`. Use `BHI_PGLITE`, `BHI_PLAYWRIGHT`, and `KEYSUITE_PDF_LIB` to point to locally installed dependencies when they are not on the Node resolution path.
