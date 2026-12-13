# V5.02.00 acceptance and reconciliation

**Status: local review candidate. Production deployment and reconciliation are pending authorization.**

## ES engineering source

The source is `005 - ES Imp (Selection) 261213 - V2.2.xlsx`, SHA-256 `06116ce6bdaf2c538e2456e2d0a5b0dd05fbeacdb46d5d747a712bd042a1e298`. The import reads engineering values from this workbook alone and carries forward previous model IDs by exact model and speed.

| Check | Result |
|---|---|
| Hydraulic coverage | 38 records at 2900 RPM, 42 at 1450 RPM, 56 distinct model names, and no duplicate model/speed keys. All 78 previous hydraulic IDs are preserved. The new records are ES 100-26H and ES 100-32H at 2900 RPM. |
| Curve validation | Each row has 20 points for flow, head, NPSHr and each of the seven reference impeller efficiency series. Source flows are ordered and retained in L/s. All source efficiencies fall within 0–100%. None of the Imp D series are proportional to flow. Each impeller set is ordered, and the independent Head and Flow exponents are positive. The ES 100-32 family NPSHr sequence at 2900 RPM and the 35.9 m ES 125-32 Head 2 at 1450 RPM match the workbook. |
| Dimensions | G and standard use their own records. H uses its corresponding standard dimensional data under the approved map. The workbook has distinct entries for five H rows in the weight, seal or casing-pressure fields. The approved standard-model mapping governs the imported H dimensional bundle. All consumed dimension fields resolve, including torque from the workbook's separate Q:R shaft-size lookup. |
| ES 100-32G | Workbook A 140 mm, F 526 mm and A+F 651 mm. Owner-approved A+F 666 mm is used in the web and KeyBot dimension data. A and F are unchanged. No other conflicting A+F totals were found. |
| Drawing | The drawing-sheet image cell contains Excel's cached `#VALUE!` marker. Its embedded PNG exists and is byte-identical to the bundled ES drawing. |

## Feature and commercial checks

| Area | Verified result |
|---|---|
| Hydraulics and Velocity Limit | Tested independent exponents, single ES flow conversion, retained HSC units, V2.2 efficiency-to-power calculations, existing motor rules, variant priority, velocity at different speeds, intermediate diameters, envelope boundaries, original-curve preservation, multi-pump duty rejection and limit on/off behavior. With no reference impeller within the limit, the fallback caps each original maximum at the velocity limit without extrapolation. |
| Bug 001 | Chrome verified ISO prefixes and catalogue group names, configuration ranks in the tested displays, stable ES matrix cells, and order updates via drag-and-drop and buttons. The database fixture verified tenant scope, authorized shared reads and stale revision rejection. ISO retains its per-row configuration selector. |
| Bug 002 | Isolated database fixtures verified BGJ and G receiving with exact configuration identity and discovery of a newly registered physical SKU. Chrome verified BGJ visibility in Add Stock. Existing service and component eligibility is retained. |
| Bug 003 | The DS key retains three independent currency prices with initial blanks and Many rarity. The protected writer saved USD, RMB and MYR and preserved them through migration replay. Local Product Assembly and Quote checks used the exact DS price with existing pump pricing rules, zero separate seal or O-ring add-ons, and no fallback to the standard price when DS was blank. Chrome verified Dynamic Seal, disabled seal/elastomer selection and the routed exact configuration. |
| Bug 004 | Chrome verified case-insensitive partial lookup, list arrow, clear button, exact registered ID selection and rejection of unknown locations in Add Stock. The same picker is wired to the other KeyStock location selectors. |
| DB and quotation protection | Isolated checks preserved prices, rarity, quantities, batches, FIFO costing, linked groups, reservations, movements, location relationships and tenant isolation. Source migrations do not write to historical quotations or BOM tables. A sealed quotation reopened, reprinted and cloned in Chrome with identical saved ES engineering, wording and price. |

## Residual checks

- V2.2 source equality between the web and KeyBot copies and equivalent ES performance/velocity results at three speeds were tested locally. Updated KeyBot TypeScript parsed successfully. Hosted Telegram and Edge PDF runs, native Safari, and the full authenticated multi-series matrix await staging.
- The V5.01.13 and V5.01.15 legacy commercial fixtures reproduce the same JKKP capitalization mismatch on the baseline and candidate. The older history harness lacks the current Commercial Duty fixture dependency. Current quotation PDF and revision fixtures passed.
- Production reconciliation, backup/restore and migration rehearsal remain gated by separate authorization. See `MIGRATION_ROLLBACK_V50200.md`.
