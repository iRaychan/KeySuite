# KeySuite V5.02.14 Phase 02 corrective verification

## Authority matrix

| Authority | Isolated result | Scope of evidence |
| --- | --- | --- |
| Costing and Quotation | PASS | Canonical save, current-store mirror, private historical audit and exact customer approval. A separate stock-cost grant controls Stock source evidence. |
| Quotation without Costing | PASS | Direct writer rejected BSI additions, price updates, duplication, removal, revisions, discount changes and forged totals. The non-BSI line on an existing mixed quotation could still be edited. Browser Quote and Cost controls were disabled. |
| Authorized Price List manager | PASS | Direct reads and writes for prices, rarity, currency multipliers and seal adjustments. Browser manager could edit Price List with Costing disabled. Quotation and private audit remained restricted. |
| Product only | PASS | Scoped catalogue reads and exact stock quantity display. Browser issued no requests for protected price tables under the restricted Product role. |
| KeyStock only | PASS with isolated scope | Exact configuration-table validation and the unchanged Stock Code interface passed. A KeyStock account without Costing was denied purchase-cost lookup in the isolated fixture. Live workflow remains NOT TESTED. |
| History only | PASS with isolated scope | History returned normal commercial data with protected BSI evidence removed. Save and Audit access were refused. The browser rendered the standard quotation print row with the expected model, price, quantity and delivery. Final assembled commercial PDF remains NOT TESTED. |
| Unauthorized | PASS | Anonymous access, out-of-scope access and cross-tenant prices and audit evidence were denied. |

## Targeted checks

| Check | Status | Evidence |
| --- | --- | --- |
| 1–3. Valid and invalid configuration writes, receipt entry point and mutation boundary | PASS | PostgreSQL fixture covered normal receipt routing and direct configuration inserts and updates. Direct table tests establish shared validation. Authenticated opening-stock, correction and reconfiguration RPC calls are NOT TESTED. |
| 4–7. BSI-only, All Series, partial series and customer authority | PASS | Isolated SQL with the deployed customer function definition and the proposed replacement. The account resolver fixture supplies controlled role inputs. Product access and customer denial were also exercised in the browser. |
| 8–11. Protected source requests, unauthorized write, Price List and authorized BSI quote | PASS | Direct PostgreSQL requests as authenticated and anonymous roles, production writer SQL, tenant RLS and Chrome/WebKit browser fixtures. Live PostgREST transport is NOT TESTED. |
| 12–15. History, mixed lines, copy/revision/reprice and Costing Audit | PASS | Canonical save and legacy mirror returned the commercial BSI line and kept the BFI line intact. The history fixture returned only commercial BSI data. The SQL history audit required an authorized reference in a readable quote. The browser tested the print row. End-to-end UI revision, PDF export and the authenticated audit dialog are NOT TESTED. |
| 16–18. Stock acquisition, Stock Code and tenant isolation | PASS | The deployed stock-cost function in the fixture preserved its existing stock-cost and Costing checks and restricted its BSI rows by staff scope. The existing Stock Code RPC accepted the new SKU identities, including the same code for different models. |
| 19–20. Clean rollback and refusal | PASS | The isolated transaction refused persistent record and drift cases. A clean rollback restored the exact prior shared function definitions. |
| 21. BFI pricing | PASS | Chrome and WebKit checked BFI SS304 single-phase and BFIN SS316 three-phase fixture pricing through the existing pricing entry point. |
| 22. V5.02.13 Assembly navigation | PASS | The existing Chrome and WebKit fixture covered a complete System, an iframe bare-pump route remaining in Pumpset and the explicit System transfer. The existing functional Assembly source is unchanged. |

## Production evidence

Read-only inspection confirmed Stock Code migration `20261219064253` and inspected the installed catalogue, receipt configuration, category rules, staff and customer functions, quotation writers, history document function and Stock purchase-cost RPC. The existing catalogue and receipt entry points had owner-only execution grants and no stored PostgreSQL dependency references on their original function OIDs. Production’s canonical writer writes the archive first, then mirrors to the legacy table. Phase 02 sanitizes that first write and passes the cleaned document through to the mirror and the save response.

The confirmation provider for current production permissions was read-only schema inspection. Tests used isolated database roles. Staging must exercise the actual authenticated endpoints and independently verify backup and recovery before release approval.

## Operational details

- The browser keeps the existing BSI price calculation. PostgreSQL enforces commercial authority and stores the calculation evidence separately. An opaque audit reference in readable quotation data carries no raw source values.
- The account-scoped browser clipboard uses the commercial snapshot. Save an automatically priced BSI item before copying to another quotation. A retained unsaved draft with no saved audit reference may require reselecting the BSI product after reopening.
- The source-cost records are reached by the existing Costing Audit interface. A quote reader also needs the applicable Costing, BSI/customer and stock-cost permissions to open protected evidence.
- The before-use rollback rejects tracked BSI references and function drift. Following any BSI use, retain its database records and use an application-only rollback if required.
