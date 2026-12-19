# KeySuite V5.02.13 acceptance

**Stock Code production migration completed and verified. V5.02.13 application acceptance remains open.** The supplied V5.02.12 FULL archive matched SHA-256 `cad364c3a4890f07403a6ee76395044b45427cd2975e93ae1f2e7e35ba9d99bc`. The user reported uploading V5.02.12 to GitHub. Its hosting status was outside this build.

| Item | Status | Evidence and limits |
|---|---|---|
| 001 · Configuration-aware stock and Product UI | PASS, local | Chrome and Playwright WebKit exercised Product stock, Dashboard and Quick Stock Check. ES 40-20 was 13, with confirmed zero and unmatched configurations rendered separately. USD, RMB, MYR and exact Stock sources were retained in the commercial fixture. Stock resolver and inventory components are unchanged from the baseline. |
| 002d · Combined conditions | PASS, local | The same verified eligibility pipeline now retains an eligible over-velocity row with a head shortfall and shows it under Least Favourable. Red velocity and amber shortfall badges use the existing result row. Runtime checks covered a simultaneous 5% shortfall, an unchecked velocity limit and exclusion above 5%. Browser fixtures exercised the actual ES reference, both pole options, opening the Ø409 mm curve, BFI reference and ISO/C4/CR frames. |
| 002 · Unresolved series paths | BLOCKED / DEFERRED | See the attachment list below. Engineering source assets and full curve calculations were preserved. Engineering regression passed. The independent technical PDF output matrix remains open. |
| 003 · Stock Code | PASS, local | Chrome and WebKit fixtures exercised read-only entry, three-second unlock, save, clear, counters, search in both views and card heading. Carried-forward SQL covers duplicate codes, atomic failure, tenant isolation, anonymous and unauthorized-write denial, and rollback with an unchanged ledger. Global live authority is open. |
| 004e · MOTOR margin | PASS, local | Real O.K.Pumps category MOTOR margin was confirmed as 18.8% in production by SELECT. C4 IE2 and C6/CR/KV IE3 were exercised with matched HP/kW, pole and converted source costs. Reference calculation follows below. |
| 004f · Fixed MYR | PASS, local | Complete price stays RM5,000 in the fixture. Converted independent costs of RM3,900, RM4,200 and RM4,500 produce RM4,200, RM4,200 and RM4,500. Without an independent enabled cost, the pricing calculation requires manual review. |
| 004g · Document discount | PASS, local runtime and browser fixtures | The existing document discount is apportioned by extended line values in cents, including mixed items, quantity and BOM leaves. RM4,200 less 10% gives RM3,780 and a RM120 shortfall versus RM3,900. Chrome and WebKit verified the warning and unchanged RM9,000 total on a two-pump mixed quote, and verified that sealing hides the advisory. The advisory leaves existing discount authority in place and does not expose confidential cost amounts to quotation viewers. Saved snapshots predating this formula retain their behavior. Live authorized advisory-to-save was not exercised. |
| 004h · Upward RM10 | PASS, local | RM4,103.50 → RM4,110, RM3,935.50 → RM3,940, RM4,100 → RM4,100, RM4,100.01 → RM4,110. Assembly display and quotation consolidation passed local quantity and mixed-component cases. The existing shared fuel amount is retained. Within a BOM, the bare component's eligible share is reflected before applying its floor and one unit rounding. Other components retain their normal rounding pool. |
| 004i · Stock costing scope | PASS, local | An exact winning Stock cost of RM4,405.50 remained the complete cost and produced RM4,410. The fixture kept quantity and insufficient-stock warning. The new calculation is limited to C4/C6/CR/KV. Other pump series, Motor, Engine and ledger paths retain their existing rules. |
| Cost and commercial routes | PASS, component / NOT TESTED, authenticated | Source inspection and pricing runtime covered the shared lookup, direct price, snapshots, Assembly and quotation consolidation. Cost trail displays Fixed or calculated complete selling price, source floor, included motor cost, MOTOR margin, deduction and rounding. An authenticated Product/Selection/Cost/BOM/quotation matrix and native-browser Cost-to-Quote parity are open. |
| Browsers and PDF | PASS, Chrome/WebKit fixtures / NOT TESTED, native Safari and Edge | Native Chrome and Playwright WebKit completed regression. Safari WebDriver did not complete its smoke session. Edge was unavailable. Engineering chart logic remained intact. Technical PDF and all authenticated PDF/template permutations remain open. |
| Production Stock Code migration | COMPLETE · database interface verified | KeySuite production `skidqdixnnnuhvarekxp` recorded the original SQL as `20261219064253`. Catalog verification confirmed the table, validated constraints, unique tenant/model key, RLS, grants and matching tenant-scoped RPC body. The existing Quick Stock RPC remains present. V5.02.12 uses the installed RPC signature. Existing production users must not execute the migration again. |
| V5.02.13 application deployment | BLOCKED pending application acceptance | The deferred engineering paths, authenticated commercial and role checks, and native-browser and PDF acceptance remain open. |

The Supabase inventory showed one managed KeySuite project and no development branches. The workspace configuration points to that production project. A separate inactive KeyAI project has no branches and no KeySuite configuration references. Its database was unavailable for inspection.

## O.K.Pumps reference calculation

The existing C4 pump margin stays **8.8%**. The independently queried MOTOR category margin is **18.8%**. With the verified reference source of **RMB1,312 × 0.8338 = RM1,093.9456**, the V5.02.13 motor deduction is **RM1,093.9456 × 0.812 = RM888.2838272**.

| Calculation | CHC 32-5 | CHC 32-6 |
|---|---:|---:|
| Complete selling price in all three versions | RM4,340.00 | RM4,680.00 |
| Complete pump source-cost floor | RM3,930.00 | RM4,240.00 |
| V5.02.11 bare selling price, reference baseline | RM3,140.00 | RM3,480.00 |
| V5.02.12 deduction at 8.8% pump category margin | RM997.6783872 | RM997.6783872 |
| V5.02.12 calculated before floor | RM3,342.3216128 | RM3,682.3216128 |
| V5.02.12 final bare selling price | RM3,930.00 | RM4,240.00 |
| V5.02.13 calculated before floor | RM3,451.7161728 | RM3,791.7161728 |
| V5.02.13 protected price | RM3,930.00 | RM4,240.00 |
| V5.02.13 after upward RM10 rounding | **RM3,930.00** | **RM4,240.00** |

The final prices agree because the cost floors bind and are already multiples of RM10. The references exclude customer-specific brand margin, commission, discounts and fuel.

## Consolidated engineering attachments

| Path | Status | Required source |
|---|---|---|
| BFI 3, 5, 8, 10, 11, 12, 13, 15 and 20 | BLOCKED | BFI V1.0 workbook or approved numbered exports. BFI 1, 2 and 4 are already verified. |
| CHC C4 · CHC 32 reduced-impeller | BLOCKED | Authoritative secondary head worksheet or approved deployed-point mapping. The previous comparison found 12 discrepancies among the 20 values. |
| CHC C6 | BLOCKED | Numbered hydraulic workbook for deployed curves. |
| KV | BLOCKED | Numbered workbook or approved mapping for active curves. |
| HSC | BLOCKED | Numbered workbook or approved mapping for active curves. |
| BGF | BLOCKED | Numbered workbook or approved mapping for active curves. |
| BSW | BLOCKED | Numbered workbook or approved mapping for active curves. |
| G | BLOCKED | Numbered workbook or approved mapping for active curves. |
| BSV | DEFERRED | Confirm applicable hydraulic selection scope and provide its numbered source if in scope. |
| Enhanced staged paths | BLOCKED | Original numbered source and approved mapping through the speed transformation. |

ES, ISO, CR, verified standard C4 and BFI 1/2/4 keep their existing verified Points 8–20 eligibility. The paths above retain V5.02.12 behavior until source validation. Release with deferred paths requires explicit acceptance. Authenticated role, commercial path and output checks remain release gates.
