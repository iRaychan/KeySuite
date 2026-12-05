# HSC V5.01.07 workbook reconciliation

## Source reconciliation

| Workbook | Sheets inspected | Imported or verified |
| --- | --- | --- |
| 005 - HSC Imp (Selection) 261205 - V1.0.xlsx | HSC Curve, HSC Dimension, HSC 4P, Description, Dimension Drawing (Png) | One 1450 rpm, 4-pole hydraulic row at HSC Curve row 47. All 63 dimensional records matched the price book after normalizing model-code spacing. HSC 4P corroborates separate head and flow exponents. |
| 010 - HSC (Pricelist) - 261205 - V1.0.xlsx | HSC-261205 | 63 models × six material/seal combinations. 276 positive USD entries total USD 3,574,178. 102 source zeros are unavailable. Source multiplier is 6.18 MYR/USD. Model rarity counts are 32 Many, 10 Common, 21 Rare. |
| 004 - HSC Baseplate 261205 - V1.0.xlsx | Baseplate, Formula | 27 exact HP mappings, six frame/gap/channel/bore definitions. The workbook provides no fabrication rates. |

CI is Cast Iron, SS impellers are SS304, SS shafts are SS420 and BR is Bronze. The workbook spells Mechanical Seal as “Meh Seal” in the price legend. The quotation and technical PDF use “Mechanical Seal”. The supplied drawing is the original PNG. The spreadsheet drawing cell C3 contains `#VALUE!`.

## Hydraulic implementation

The supplied reference is Ø530 mm and the distinct source impellers are Ø530, Ø486, Ø442 and Ø398 mm. Head exponent is 2 and flow exponent is 1 for the supplied model. Both are stored by curve record.

- For diameter ratio `d = D/Dmax` and speed ratio `s = rpm/reference rpm`, `Qref = Q/(d^flowExponent × s)` and `H = Href(Qref) × d^headExponent × s²`.
- Head, NPSHr and efficiency use the same reference-flow coordinates. Duplicate source flow coordinates are averaged for interpretation, then interpolated. Efficiency is interpolated between the source diameter curves. NPSHr scales with `s²`. Power uses `ρgQH/η`, with the same water density and HP conversion as the existing ES solver.
- The HSC 4P sheet also shows a reference efficiency flow header independent of impeller diameter. The implementation follows the requested shared adjusted flow coordinates so the charts, BEP and duty calculations use one coordinate system. The isolated “kW” column value of 0.68 has no verified engineering interpretation and is not used to impose a shaft torque limit.
- The original ES branch retains its polynomial fits and reference-flow formula. The fixture exercises a synthetic alternate exponent of 1.4 to detect accidental application of the current model's exponent or double speed scaling.

## Dimensional implementation

- Exact frame lookup uses selected Motor or Engine HP. An unmapped rating requires an explicit manual frame and dimensions. The workbook's Formula note says HP plus shaft, which conflicts with the approved HP-only rule.
- Motor `L = L1 + L2 + 6 + motor L`. `L6 = ceil(L2 + U/2 + 6 + (BB−B)/2 + B + C + E)`. The `0.15 ×` unrounded expression drives the workbook L4 thresholds. `L5 = L6 − 2×L4`. D uses 6 holes above the workbook's 1000 mm unrounded span threshold, otherwise 4, times the selected frame bore.
- `W1 = ceil(max(326, max(pump foot L, driver AB or Engine width) + 2×gap))` and `W2 = W1 − gap`. Overall W covers W1 and the workbook envelope expression using W3 + W4 or driver width and gap. The interpretation of “Pump L” is the source foot-hole L column. W and W1 are distinct.
- `H = H1 + H2 + H3 + frame + max(0, motor H − pump center) + 9`. The drawing is read with shaft center at H1 + H2. H5 uses the workbook's separate 3 mm allowance and positive motor H minus pump H1 difference. `Weight = ceil((pump kg + Motor kg)×1.3)`.
- Engine L uses the same pump L1 and L2 with the actual catalogue Engine length. Engine overall width follows the same envelope and W1 uses Engine width. Shaft-height difference is estimated at zero where unavailable. Engine mounting-hole geometry and total Engine pumpset weight are unavailable.
- The workbook supplies PN10, PN16 and PN25 flange records. The implementation uses the lower published flange rating if the two ratings differ. A separate casing-pressure column is absent.

HSC starts with an independent price book. Initial non-price inputs reuse the existing independent ISO book defaults of 6 m stock length, RM10 material rounding, 1.33 waste factor, and paint, thinner, welding rod and oxygen coverage factors of 10, 20, 1 and 50 respectively. These are configurable defaults. Unverified HSC prices, labour, MISC, consumable prices and fabrication quantities remain blank. The central tank book retains its saved prices.
