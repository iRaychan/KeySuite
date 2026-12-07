# KeySuite V5.01.12 regression report

Tests ran locally using Chromium, DOM fixtures and PGlite. Live customer data, authenticated staging and production were outside this release check.

## Bug 001 — Cold Item

| # | Expected | Actual | Status |
|---:|---|---|---|
| 1 | USD-only is Hot | Positive USD cell made the exact model Hot. | PASS |
| 2 | RMB-only is Hot | Positive RMB cell made the exact model Hot. | PASS |
| 3 | MYR-only is Hot | Positive MYR cell made the exact model Hot. | PASS |
| 4 | STOCK-only is Hot | Exact stocked model was Hot with only RMB enabled. | PASS |
| 5 | Multiple sources qualify | USD/RMB/MYR fixture was Hot. Costing used the enabled MYR source. | PASS |
| 6 | No valid sources is Cold | Empty catalogue and stock fixture was Cold. | PASS |
| 7 | Zero catalogue defaults are Cold | Three zero catalogue cells did not qualify. | PASS |
| 8 | Valid zero-cost STOCK is Hot | Exact available STOCK costing RM0 was Hot. | PASS |
| 9 | Missing STOCK stays unavailable | Absent, null-cost, fully allocated and unrelated configuration fixtures did not qualify. | PASS |
| 10 | RMB-only customer, USD-only model remains Hot | Hot, automatic pricing unavailable. | PASS |
| 11 | USD-only customer, RMB-only model remains Hot | Hot, automatic pricing unavailable. | PASS |
| 12 | STOCK-only customer, MYR-only model remains Hot | Hot, automatic pricing unavailable. | PASS |
| 13 | Rarity does not affect classification | Many, Common, Rare and Fixed were all Hot. Invalid brand margin blocked pricing while the model remained Hot. | PASS |
| 14 | Material and model identities remain exact | Separate CHC material sources, BFI material/phase, ES/ISO/HSC material/seal and new KV material columns gave independent results. CHC generation and unrelated model labels did not share prices. | PASS |
| 15 | Cold Item checkbox keeps existing grouping | Chromium kept both classifications when ticked and kept the two Hot CHC entries when unticked. An unpriced HSC retained its fallback. | PASS |
| 16 | CHC C6 32-40 and 32-40-2 are Hot with saved prices | Both passed at 32 m³/h and 48 m using fixture RMB 3,468 with USD only enabled. Automatic pricing was unavailable. | PASS |
| 17 | Representative families use the same logic | HSC, ES and CHC checked through Quick Selection. ISO, KV, CR, BFI/BFIN, BGF, G and BSW checked at the shared resolver with exact fixture configuration keys. | PASS |
| 18 | Existing commercial pricing and permissions still apply | Disabled currency remained unavailable. Commercial result remained identical before and after a badge lookup. Chromium passed authorized HSC transfers, denied HSC quote and BOM routes, and ES pricing, fuel and accessory cases. Full authenticated staging across every entry point, including stock-only models under roles without stock-cost visibility, remains unverified. | PASS for local scenarios; NOT TESTED for staging |

## Update 01 — KV catalogue

| # | Expected | Actual | Status |
|---:|---|---|---|
| 1 | KV 20-30-1 is available | Present in Product catalogue and SQL seed. Hydraulic release depends on a verified mix. | PASS for catalogue |
| 2 | KV 20-40-1 is available | Present in Product catalogue and SQL seed. Hydraulic release depends on a verified mix. | PASS for catalogue |
| 3 | Identify any third missing KV 20 entry | 18 workbook rows against 16 existing rows. Exactly two additions. | PASS |
| 4 | Verify the exact KV 100 catalogue | All 17 distinct models from KV rows 340–356 appear in the catalogue and map to the expected IDs. | PASS |
| 5 | No duplicate model identities | 297 existing hydraulic records plus 19 catalogue-only records. 316 distinct IDs. Running the seed again retained the saved row. | PASS |
| 6 | Verify new curve inputs against workbook | Existing KV 20 flow, NPSHr, head, efficiency and power inputs match. New KV 20 mixes are absent. KV 100 performance row is blank. No new curves were generated. | NOT TESTED for new curves |
| 7 | Select new models and calculate a duty point | New entries were excluded from duty-based selection. Existing KV 20-40 solved a fixture duty with finite head, efficiency, NPSHr and shaft power. | NOT TESTED for new models |
| 8 | Verify new hydraulic motor recommendations | Workbook HP/kW appear in Product. Missing hydraulic inputs prevent calculated recommendations. | NOT TESTED for recommendations |
| 9 | Verify dimensions and material configurations | Read all 19 spec rows, checked group dimensions and model constraints. Product displayed verified KV 100 specs. Existing KVC, KV, KVN, KVD and KVSD price variants remain available. | PASS |
| 10 | See new Price List entries | Existing Price List code loaded database-shaped rows. The local seed returned every target ID and row number. | PASS |
| 11 | Prices and rarity are independent by variant | KVD and KV changed independently in the Price List fixture. KVN stayed at 0. PGlite saved distinct KVD/KVSD USD values and rarities. | PASS |
| 12 | Save and reload new prices | Simulated Price List reload retained both edits. Actual existing save RPC persisted fixture prices in PGlite and denied an Admin write. | PASS locally |
| 13 | Cost and assemble a new model | Priced KV 100-20 produced a complete-pumpset Assembly transfer through the real pricing and Product functions with a fixture destination. Full Assembly UI and bare-shaft automatic costing remain unverified. | PASS for complete-package transfer; NOT TESTED for full UI |
| 14 | Generate a quotation for a new model | Product transferred a priced KV 100-20 quotation item with its stable ID and verified 25 HP description. The destination was mocked. | PASS for transfer; NOT TESTED for saving a KV quote end to end |
| 15 | Generate Performance Curve PDF for new models | Curve buttons are disabled pending data. No hydraulic PDF can be verified for the new models. | NOT TESTED for new models |
| 16 | Resolve the new KeyStock mappings | Real local KeyStock catalogue returned all 19 IDs under KV with the five variants. A KVSD batch receipt with RM0 became available via the stock-cost RPC. | PASS |
| 17 | New model is Cold when unpriced and Hot when priced | KV 100-20 was Cold at initialization. Saved KVD and KV variants turned Hot and KVN stayed Cold. Test ran at the shared resolver because there is no verified new curve. | PASS at resolver; NOT TESTED in duty results |
| 18 | Preserve existing models, curves, prices and stock | Compared all baseline KV engineering records and static price/rarity seeds. PGlite migration preserved existing catalogue rows, inventory, stock configuration and mappings. Earlier FIFO and highest remaining batch checks passed. | PASS locally |

## Earlier functionality

| Expected | Actual | Status |
|---|---|---|
| Keylargo and TESK cover letter alone on page 1, items starting on page 2 | Rendered both two-page quotation fixtures in Chromium and visually inspected all four pages. The manifold item started on page 2 and retained the RM3,310 total. | PASS |
| Existing HSC identity, quote, display and preference behavior | Chromium passed both 800 m³/h fixture duties, previous duplicate-quote case, permitted and denied routes, selection navigation, and stored brand/series preference scenarios. | PASS |
| ES/ISO Engine toggle, baseplate, accessories and commercial pricing | Chromium passed Engine and motor selection, exact Engine RPM fixtures, shared costing, alignment, one-driver assembly, and ES Assembly/Pumpset/System/Quote pricing. PGlite passed V5.01.04–V5.01.10 data regressions. | PASS |
| Manifold description remains intact | Previous RM3,310 reference, alternate tank, copied item, local save/reopen and sealed/revised cases passed. | PASS |
| All prior series and complete workflows in an authenticated deployment | No connected staging tests, live production observations or full CR, BFI, BSW and KV commercial replay were performed. | NOT TESTED |

To rerun the focused checks, use `tests/v50112-release.cjs` with jsdom, `tests/v50112-catalogue-db.cjs` with PGlite, and `tests/v50104-engine-browser.cjs --v50111` with Playwright and Chromium. Set `KEYSUITE_BASELINE` to the extracted V5.01.11 FULL for the exact preservation assertions. `KEYSUITE_TEST_OUTPUT` enables local PDF fixture output in the Chromium suite.
