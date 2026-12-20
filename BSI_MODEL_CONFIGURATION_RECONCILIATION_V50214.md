# V5.02.14 Phase 01 BSI model and configuration reconciliation

This report reconciles the approved sales catalogue with the Desktop workbook and the phase rule confirmed for Phase 01.

## Source and baseline

- **PASS** — The user confirmed the Desktop workbook `004 - BSI -  261220 - V1.0.xlsx` as the source.
- Workbook SHA-256 is `f991101a425de16a2d746c1e01f2b21a49b14db27c930a0a5865724086c42607`.
- **PASS** — The V5.02.13 corrective FULL is the local baseline for the files compared. PR #3 merged as `20f00964ef58c5dc5567ae5244f1bb0353120ec4`, and its Publish KeySuite website workflow succeeded. Fourteen application, version, pricing, authority, KeyStock and migration files matched the local build by Git blob SHA. The deployed repository workflow is outside the local application archive and belongs in the repository.

## Evidence and decisions

| Check | Status | Evidence |
|---|---|---|
| Base models | PASS | `BSI!B4:B56` contains 53 distinct base models. All eleven counts agree with the brief. Use the Model column as the identity. The secondary Model 2 column can omit a model suffix. |
| Pricelist reconciliation | PASS | `Pricelist!C4:C83` contains 80 distinct models. It includes every model in the model sheet and 27 additional models, listed below. Both source-price columns are blank. |
| Motor and connections | PASS | The model sheet lists kW, HP, inlet and outlet for each of the 53 base models. The table below transcribes those values. |
| Material and phase availability | PASS | SS304 uses BSI. SS316 uses BSIN. Both materials offer 1 Phase through 3 HP inclusive and 3 Phase throughout. Three-phase names end in T. The user confirmed the phase rule separately because the model master has no availability matrix. |
| Seal and elastomer descriptions | PASS | The catalogue has five pairings from the workbook. Carbon / Ceramic + Viton is standard. The other pairings are SiC / SiC + Viton, TC / TC + Viton, Carbon / SiC + EPDM and SiC / SiC + NBR. The EPDM row supplies the Carbon / SiC pairing. The user corrected the NBR description to show NBR. |
| Quote and stock identity | PASS | The isolated migration generated 198 unique SKUs across both materials. Each SKU has five approved seal and elastomer choices. Stock Code accepts each BSI SKU through the existing family and model-key mechanism. |
| Live customer, staff and inventory acceptance | NOT TESTED | Source validation and isolated fixture results are recorded in the acceptance report. |

BSI curves, technical PDFs, engineering selection and automatic assembly are reserved for a future release.

## Integration review

- Use the BFI layout and the shared commercial calculation and quotation paths. Store BSI prices and rarity against independent material and phase identities. Start with Many and unset source amounts. Keep BFI-specific phase fallback, efficiency rules, engineering data and automatic assembly out of BSI.
- A dedicated additive Supabase migration is required. KeyStock resolves models and variants through `keystock.catalog()`, receipts validate them through the existing server-side path, and commercial family scope and pricing configuration have server-side registries. Extend those paths additively for BSI with the existing tenant and role enforcement. Stock Code already uses catalogue keys and the family gate. Its migration can stay byte-for-byte as applied.
- Use one shared catalogue mapping to keep BSI/BSIN names, price keys, and exact KeyStock configurations consistent. Normal quotation snapshots and commercial PDF should receive those same identities. Curve and Assembly slots stay empty.

## Model master

| Sub-series | Base models |
|---|---:|
| BSI 1 | 4 |
| BSI 2 | 4 |
| BSI 3 | 4 |
| BSI 4 | 5 |
| BSI 5 | 5 |
| BSI 7 | 3 |
| BSI 8 | 10 |
| BSI 10 | 4 |
| BSI 12 | 8 |
| BSI 16 | 3 |
| BSI 20 | 3 |
| **Total** | **53** |

Each row represents a base model. All 53 base models have three-phase configurations in both materials. Forty-six models have single-phase configurations in both materials. The remaining seven models are three-phase only. This gives 106 three-phase and 92 single-phase SKUs. The phase suffix follows the full model code, including any existing B suffix.

| Workbook row | SS304 base | SS316 naming equivalent | kW | HP | Suction | Discharge |
|---:|---|---|---:|---:|---|---|
| 4 | BSI 1-2 | BSIN 1-2 | 0.25 | 0.34 | G1 | G1 |
| 5 | BSI 1-3 | BSIN 1-3 | 0.25 | 0.34 | G1 | G1 |
| 6 | BSI 1-4 | BSIN 1-4 | 0.37 | 0.5 | G1 | G1 |
| 7 | BSI 1-5 | BSIN 1-5 | 0.37 | 0.5 | G1 | G1 |
| 8 | BSI 2-2 | BSIN 2-2 | 0.25 | 0.34 | G1 | G1 |
| 9 | BSI 2-3 | BSIN 2-3 | 0.37 | 0.5 | G1 | G1 |
| 10 | BSI 2-4 | BSIN 2-4 | 0.55 | 0.75 | G1 | G1 |
| 11 | BSI 2-5 | BSIN 2-5 | 0.55 | 0.75 | G1 | G1 |
| 12 | BSI 3-2 | BSIN 3-2 | 0.25 | 0.34 | G1 | G1 |
| 13 | BSI 3-3 | BSIN 3-3 | 0.37 | 0.5 | G1 | G1 |
| 14 | BSI 3-4 | BSIN 3-4 | 0.55 | 0.75 | G1 | G1 |
| 15 | BSI 3-5 | BSIN 3-5 | 0.55 | 0.75 | G1 | G1 |
| 16 | BSI 4-2 | BSIN 4-2 | 0.37 | 0.5 | G1 | G1 |
| 17 | BSI 4-3 | BSIN 4-3 | 0.55 | 0.75 | G1 | G1 |
| 18 | BSI 4-4 | BSIN 4-4 | 0.75 | 1 | G1 | G1 |
| 19 | BSI 4-5 | BSIN 4-5 | 0.75 | 1 | G1 | G1 |
| 20 | BSI 4-6 | BSIN 4-6 | 1.1 | 1.5 | G1 | G1 |
| 21 | BSI 5-2 | BSIN 5-2 | 0.37 | 0.5 | G1 | G1 |
| 22 | BSI 5-3 | BSIN 5-3 | 0.55 | 0.75 | G1 | G1 |
| 23 | BSI 5-4 | BSIN 5-4 | 0.75 | 1 | G1 | G1 |
| 24 | BSI 5-5 | BSIN 5-5 | 0.75 | 1 | G1 | G1 |
| 25 | BSI 5-6 | BSIN 5-6 | 1.1 | 1.5 | G1 | G1 |
| 26 | BSI 7-3 | BSIN 7-3 | 1.3 | 1.75 | G1¼ | G1 |
| 27 | BSI 7-4 | BSIN 7-4 | 1.85 | 2.5 | G1¼ | G1 |
| 28 | BSI 7-5 | BSIN 7-5 | 2.2 | 3 | G1¼ | G1 |
| 29 | BSI 8-20-1 | BSIN 8-20-1 | 0.75 | 1 | G1½ | G1½ |
| 30 | BSI 8-20 | BSIN 8-20 | 1 | 1.34 | G1½ | G1½ |
| 31 | BSI 8-30-1 | BSIN 8-30-1 | 1.5 | 2 | G1½ | G1½ |
| 32 | BSI 8-30 | BSIN 8-30 | 1.85 | 2.5 | G1½ | G1½ |
| 33 | BSI 8-40-1 | BSIN 8-40-1 | 2.2 | 3 | G1½ | G1½ |
| 34 | BSI 8-40 | BSIN 8-40 | 2.2 | 3 | G1½ | G1½ |
| 35 | BSI 8-2B | BSIN 8-2B | 0.75 | 1 | G1½ | G1½ |
| 36 | BSI 8-3B | BSIN 8-3B | 1.1 | 1.5 | G1½ | G1½ |
| 37 | BSI 8-4B | BSIN 8-4B | 1.5 | 2 | G1½ | G1½ |
| 38 | BSI 8-5B | BSIN 8-5B | 2.2 | 3 | G1½ | G1½ |
| 39 | BSI 10-2 | BSIN 10-2 | 1.2 | 1.61 | G1½ | G1½ |
| 40 | BSI 10-3 | BSIN 10-3 | 2.2 | 3 | G1½ | G1½ |
| 41 | BSI 10-4 | BSIN 10-4 | 3 | 4 | G1½ | G1½ |
| 42 | BSI 10-5 | BSIN 10-5 | 3 | 4 | G1½ | G1½ |
| 43 | BSI 12-20-1 | BSIN 12-20-1 | 1.5 | 2 | G1½ | G1½ |
| 44 | BSI 12-20 | BSIN 12-20 | 1.85 | 2.5 | G1½ | G1½ |
| 45 | BSI 12-30-1 | BSIN 12-30-1 | 2.2 | 3 | G1½ | G1½ |
| 46 | BSI 12-30 | BSIN 12-30 | 3 | 4 | G1½ | G1½ |
| 47 | BSI 12-2B | BSIN 12-2B | 1.1 | 1.5 | G1½ | G1½ |
| 48 | BSI 12-3B | BSIN 12-3B | 1.85 | 2.5 | G1½ | G1½ |
| 49 | BSI 12-4B | BSIN 12-4B | 2.2 | 3 | G1½ | G1½ |
| 50 | BSI 12-5B | BSIN 12-5B | 3 | 4 | G1½ | G1½ |
| 51 | BSI 16-2 | BSIN 16-2 | 1.5 | 2 | G2 | G2 |
| 52 | BSI 16-3 | BSIN 16-3 | 2.2 | 3 | G2 | G2 |
| 53 | BSI 16-4 | BSIN 16-4 | 3 | 4 | G2 | G2 |
| 54 | BSI 20-2 | BSIN 20-2 | 1.85 | 2.5 | G2 | G2 |
| 55 | BSI 20-3 | BSIN 20-3 | 3 | 4 | G2 | G2 |
| 56 | BSI 20-4 | BSIN 20-4 | 4 | 5.5 | G2 | G2 |

## Pricelist-only exclusions

| Pricelist row | Model |
|---:|---|
| 4 | BSI 1-1 |
| 9 | BSI 1-6 |
| 10 | BSI 1-7 |
| 11 | BSI 2-1 |
| 16 | BSI 2-6 |
| 17 | BSI 2-7 |
| 18 | BSI 3-1 |
| 23 | BSI 3-6 |
| 24 | BSI 3-7 |
| 25 | BSI 4-1 |
| 31 | BSI 4-7 |
| 32 | BSI 5-1 |
| 38 | BSI 5-7 |
| 39 | BSI 7-1 |
| 40 | BSI 7-2 |
| 44 | BSI 8-10 |
| 51 | BSI 8-1B |
| 56 | BSI 8-6B |
| 57 | BSI 10-1 |
| 62 | BSI 12-10 |
| 67 | BSI 12-1B |
| 72 | BSI 15-1 |
| 73 | BSI 15-2 |
| 74 | BSI 15-3 |
| 75 | BSI 15-4 |
| 76 | BSI 16-1 |
| 80 | BSI 20-1 |
