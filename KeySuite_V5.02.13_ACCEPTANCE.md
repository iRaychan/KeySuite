# KeySuite V5.02.13 acceptance

**Stock Code production migration completed and verified. V5.02.13 application acceptance remains open.**

## Assembly navigation follow-up

| Check | Status | Evidence |
|---|---|---|
| Assembly destination and delay | PASS · Chrome / Playwright WebKit fixture | A parent action that added VMS 32-5 as a Pumpset reproduced the empty System redirect on the old coordinator. The corrected action kept Pumpset open at RM3,930 and retained its local draft. The existing iframe Pumpset route also remained in Pumpset. A complete System still opened and ran the 500 ms navigation for its own draft and inserted BOM line. |
| Automatic BOM and pricing | PASS · targeted fixture | A complete System retained two Pumpsets and the automatically sized 11 kW panel, totaling RM26,410 using fixture prices. The orange System button transferred the original Pumpset BOM. Motor, panel, manifold, tank, commercial authority and pricing rules were unchanged. The fixture covered automatic panel selection. It did not recalculate the live customer’s manifold, tank or motor configuration. |
| Stale callbacks and saved Systems | PASS · Chrome / Playwright WebKit fixture | A new action without a successful result left an unrelated saved System alone. Navigation to Pumpset after a completed add canceled the old timer. An in-flight add superseded by navigation to Dashboard could not add or reopen a System. |
| Native Safari follow-up | NOT TESTED · corrected build | The user's earlier native Safari tests found a populated RM26,410 System with both checkbox settings on the pre-correction build. Repeat on the corrected branch after GitHub Actions succeeds. Prior release gates remain below. |

The guard uses the operation and the actual inserted draft and item. It does not use the Bare Shaft Pump setting, selling brand or product series. No new Supabase migration is required.

## Final corrective acceptance

The supplied V5.02.13 FULL archive was used as the corrective baseline. Its SHA-256 is `75ba7d9b7469bbda8554b0e893070898b30fb4e506ccbe23caaa7890a23f4bc5`.

| Check | Result | Evidence |
|---|---|---|
| 001a · Bare Pump Costing Audit | PASS · local pricing and rendering fixture | VMS 32-5 / CHC 32-5 reproduced the reported selling prices. The old audit used the finished bare value in earlier commercial stages and misassigned adjustments to Final Discount and Component Adjustment. Existing pricing arithmetic independently reproduced both reported finals. C4, C6, CR and KV pricing regressions passed, including Fixed MYR, Stock, floor and BOM cases. |
| 002a · Stock Code sidebar | PASS · Chrome / Playwright WebKit | Computed button background was `#E5E7EB` on the existing navigation button. |
| 003a · Series selector | PASS · Chrome / Playwright WebKit | One series at a time. CHC C4 and C6 use the existing labels. The 3,001-model fixture included catalogue-only models, series counters and search. |
| 003b · Stock Code rendering | PASS · Chrome / Playwright WebKit fixture. NOT TESTED · native Safari | The previous All Series path generated the entire catalogue and all edit controls, repeatedly sorted it during edits, and scanned regenerated content in an observer. The corrected page caches the series index, renders at most 50 rows and inputs, and skips unrelated observer work. The fixture completed repeated entry, series and page changes, searching, editing multiple codes, saving and clearing, canceled series changes and refresh, and refresh after saving. Safari WebDriver timed out. The native crash mechanism and native stability remain unverified. |
| 003c / 003d · Table layout | PASS · Chrome / Playwright WebKit | At desktop width, the table measured approximately half the available content width. Columns matched across series and edit modes, and inputs were left aligned. The table widens within the content area on narrow viewports. |
| 003e · Header and Stock Code behavior | PASS · Chrome / Playwright WebKit | Hold 3s to Edit and Save All shared the header position beside Refresh. The fixture verified the hold, duplicate-code independence, both search paths, model card display, batch persistence, clearing, canceled refresh with drafts, and read-only role enforcement. Fixture writes used a mock RPC. |
| Engineering references A–C | PASS · Chrome / Playwright WebKit | At 130 m³/hr and 90 m, ES 65-26 had ≈2.53% head shortfall and excess velocity with the limit enabled. With the limit off it retained only the shortfall flag. At 93 m it was excluded. No curve data or selector code changed. |
| Remaining acceptance | BLOCKED / NOT TESTED / DEFERRED | Native Safari and Edge acceptance, authenticated commercial and role checks, PDF acceptance, and the deferred engineering paths below remain open. |

| VMS 32-5 audit fixture | Assembly | Individual |
|---|---:|---:|
| Complete Pump Selling Price | RM4,540.00 | RM4,870.00 |
| Motor Deduction at 18.8% MOTOR margin | −RM888.28 | −RM888.28 |
| Calculated Bare Pump Price | RM3,651.72 | RM3,981.72 |
| Complete Pump Source Cost Floor | RM3,930.00 | RM3,930.00 |
| Floor Adjustment | +RM278.28 | RM0.00 |
| Upward RM10 Rounding | RM0.00 | +RM8.28 |
| Final price, before and after audit correction | **RM3,930.00** | **RM3,990.00** |

See `TESTING_BRANCH_V50213.md` for the native Safari acceptance sequence. No new Supabase migration is required. See `MIGRATION_COMPATIBILITY_V50213.md`.

## Prior V5.02.13 acceptance evidence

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
