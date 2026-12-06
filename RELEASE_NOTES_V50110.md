# KeySuite V5.01.10

Corrective build for local review, 6 December 2026. The source baseline is the supplied `KeySuite_V5.01.09_FULL.zip` with SHA-256 `4d93d4a320f7cecbd7128769a0d848ff66678dc2c2d6133dbf2d78df5f167998`. The FULL package contains the complete application. The UPGRADE package overlays that baseline.

## Root causes and changes

| Bug | Root cause in V5.01.09 | V5.01.10 behavior |
|---|---|---|
| 001 | Engine accessory panels had their own press-and-hold locks on top of the existing pricing permission checks. Their editable fields also used panel-specific presentation. | Authorized users can edit and save Tank Size and Battery & Cable directly. The panels retain server-side authorization, Fixed rarity, MYR labels, centered rarity controls, right-aligned amounts, positive-price highlighting, and separate blank and explicit-zero values. |
| 002 | The Engine calculation folded the battery into adjusted source cost. The Baseplate calculation folded the tank into fabrication source cost. Both were then passed through commercial stages. The audit calculated its Motor Adjustment from the motor-only field while displaying a running total that included the battery. | Fixed battery and tank prices carry their own amount and audit line after commercial rounding. Non-Fixed accessories still follow their existing commercial stages. Engine and Baseplate remain separate BOM components. |
| 003 | HSC product curves received the shared ES iframe viewport setup through their product entry point. Selection and Quick Selection went through a different entry path, allowing HSC's intrinsic width to exceed the visible frame. | Selection, Quick Selection and Product Curve use the ES responsive viewport and layout, including the header actions and performance panels. HSC retains its original Material and Seal Type controls. |
| 004 | HSC was registered as a standalone Selection link while the dynamic B.G.Reich family map omitted it. | HSC appears once, under B.G.Reich between ES and ISO. The dynamic brand and series authorization checks apply. |
| 005 | The ES editor stored one rarity at model level and showed one material at a time. The HSC editor showed one material at a time despite having a configuration-level source table. | Both lists show a KV-style grid with one row save, independent price and rarity controls, and synchronized scrollbars. The ES migration seeds configuration rarity from effective model rarity. HSC keeps its existing configuration and currency records and displays the effective multipliers. USD, RMB, MYR and the HSC Stock view retain their existing roles. |
| 006 | Quick Pump Selection used a generic catalogue-row fallback that omitted HSC pricing and exact configuration lookup. It could mark a valid HSC source cold. | When a customer pricing context is available, the shared lookup uses the family calculator with commercial brand, model, configuration, eligible source and applicable rarity. With no configured HSC pricing route, the catalogue check looks for a positive source for the exact configuration. Genuine unpriced results retain Cold Item behavior. |
| 007 | ES and ISO Baseplate books could save fabrication unit prices in both Motor and Engine settings. | Saving either panel stores the six shared prices in the family's Motor/general book and removes the duplicate Engine keys. Both calculations use the saved rates. Existing disagreements show both amounts and the proposed value for confirmation before the shared values are saved. Quantities, coverage and rounding remain panel-specific. |
| 008 | The HSC header's action group inherited a general layout rule that placed it next to the title. | The right-aligned controls use ES sizing and order. The HSC model's available pole data determines which curve buttons appear. |
| 009 | The HSC importer discarded the workbook's zero-flow power multiplier. The chart drew only positive station power samples. | The HSC chart reads each imported multiplier and extends the power curve to zero flow using the existing adjusted second point. The browser and PDF use the same underlying curve in their established display units. |

## Calculation changes

### Fixed Battery & Cable and Tank Size

Let `B` be converted equipment or fabrication cost plus any normal source adjustment, `A` the configured accessory amount, and `C(x)` the applicable commercial calculation before final rounding. `R10(x)` rounds up to the nearest RM10.

```text
Before, Fixed battery = R10(C(B + A / rarityFactor(engine)))
Before, Fixed tank    = R10(C(B + A))

After, Fixed accessory = R10(C(B)) + A
After, grouped quote   = R10(sum(quantity × commercial before-fuel value) + consolidated fuel)
                         + sum(quantity × Fixed accessory amount)
After, shared-fuel BOM = sum(quantity × (R10(commercial unit value + allocated unit fuel)
                                        + Fixed accessory amount))
```

`C` applies the established Brand Margin and Category Margin as divisions by `1 − rate`, then applies the qualifying normal and rare factors, trimming where relevant, transport, commission, Individual set discount, final discount and the applicable fuel charge. Consolidated and shared-fuel routes allocate fuel using their existing rules. The original Fixed equipment branch still applies Brand Margin to the equipment. A Fixed accessory enters each route after its equipment or BOM price has been calculated.

For non-Fixed accessories, the existing source-stage rarity factor is `rarityFactor(accessory) / rarityFactor(component)`. A Fixed source-stage battery was formerly divided by the Engine's rarity factor and then affected by the other commercial factors and rounding. The local paired cases give exactly RM1,500 for 12V, RM2,500 for 24V and RM1,000 for the difference. For the example base of RM42,960, the corresponding totals are RM44,460 and RM45,460.

### Rarity and shared fabrication prices

ES previously used `model.rarity` to price all variants. It now uses `variant.rarity ?? model.rarity ?? 'common'`. The HSC calculator continues to take rarity from the selected model, material/seal and eligible currency row. Prices and explicit zero entries retain their separate source values.

For ES and ISO, the fabrication contribution is still `paint / paint coverage + thinner / thinner coverage + welding rod / welding coverage + drilling rate × drilling quantity + bolt and nut rate × bolt and nut quantity + oxygen / oxygen coverage`. Previously, the six numerators or rates could come from different Motor and Engine books. They now come from one saved set per family after any legacy conflict is resolved. Each panel supplies its own coverage, quantities and C-Channel material rounding.

### HSC zero-flow power

The supplied workbook is `005 - HSC Imp (Selection) 261205 - V1.0.xlsx`. Its one populated `HSC Curve` model/speed row is HSC 250-200-520, 530 mm at 1450 RPM. `N47` is 100 m³/h and `HF47` is 0.68. The existing approved HSC fits give 108.247053 m head and 26.733032% efficiency at that station.

```text
Before   The Power curve starts at the first usable positive station.
Second   P(100) = 9.80665 × (100 / 3600) × 108.247053 / 0.26733032 ≈ 110.302675 kW
After    P(0) = P(second adjusted station) × workbook multiplier
         P(0) = 110.302675 × 0.68 = 75.005819 kW = 100.584460 HP
```

The existing speed and impeller adjustments determine the second station in each plotted curve. A valid multiplier adds a single zero-flow point. A blank multiplier keeps the existing positive samples. The supplied workbook contained no second populated multiplier row. A different valid multiplier and missing multiplier were checked with synthetic test data.

See [migration and rollback](DEPLOYMENT_V50110.md), [regression report](REGRESSION_V50110.md), and [modified files](MODIFIED_FILES_V50110.txt).
