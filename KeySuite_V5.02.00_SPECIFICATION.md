# KeySuite V5.02.00 — ES Engineering Upgrade & Corrective Build

## 1. Build instructions

- Base version: V5.01.19.
- Target version: V5.02.00.
- Implement all approved requirements below.
- Preserve all existing approved functionality.
- Do not introduce unrelated improvements or redesigns.
- Do not repeat previously completed investigations unnecessarily.
- Reuse existing verified source code, architecture, components and calculation functions wherever appropriate.
- Usage is very limited. Work efficiently and minimise unnecessary tool calls, repeated source inspection and lengthy progress reports.
- If an essential attachment or authoritative source is missing, ask me to attach it immediately instead of spending usage searching or reconstructing it.
- Do not sacrifice engineering accuracy, commercial accuracy or database integrity to reduce usage.

## 2. ES Engineering Upgrade

Authoritative engineering source:

`005 - ES Imp (Selection) 261213 - V2.2.xlsx`

Use V2.2 as the sole engineering data source. Its values take precedence over earlier discussions. Validate the workbook before integrating its data and report inconsistencies without changing source values. The owner approved one explicit correction: ES 100-32G A+F is 666 mm (A 140 mm + F 526 mm).

### Part A — Head and Flow Multipliers

Implement independent Head and Flow multipliers for ES, following the approved HSC calculation concept.

- Excel Multiplier = Head exponent.
- Excel Multiplier F = Flow exponent.

Calculation:

H₂ = H₁ × (D₂ / D₁) ^ Multiplier

Q₂ = Q₁ × (D₂ / D₁) ^ Multiplier F

Where D₁ is the reference impeller diameter and D₂ is the target impeller diameter.

Use the correct multiplier for each hydraulic model and speed.

ES source flow data is in L/s. Convert to m³/hr by multiplying by 3.6 exactly once.

HSC source flow data is already in m³/hr. Do not apply the ES conversion to HSC.

Do not modify existing ISO or other series hydraulic calculation methods.

### Part B — Efficiency

- Replace ES efficiency data with the approved V2.2 data.
- Retain existing approved efficiency interpolation methodology.
- Absorbed power, recommended motor HP and dependent calculations must follow the updated efficiency.
- Preserve existing motor selection and safety factor rules.

### Part C — Engineering Corrections and Variant Priority

#### C1 — NPSHr correction

Update ES 100-32 and ES 100-32G at 2900 RPM using the new V2.2 NPSHr data.

Previously approved NPSHr sequence:

2.3, 2.4, 2.5, 2.6, 2.6, 2.6, 2.6, 2.7, 2.8, 3.0, 3.2, 3.5, 4.0, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5, 5.5 m.

Verify against the authoritative Excel source.

#### C2 — Head correction

ES 125-32 at 1450 RPM:

Head 2 corrected from 25.9 m to 35.9 m.

#### C3 — Variant priority

Apply globally across all applicable ES model families.

Priority:

1. G variant
2. H variant
3. Nil suffix / standard variant

Group variants by base model and RPM.

G represents the larger shaft and improved lubrication variant.

H represents the improved lubrication variant.

Nil represents the standard variant.

Do not hardcode this rule only for ES 100-26 or ES 100-32.

#### C4 — Stock independence

Stock availability must not affect variant priority.

#### C5 — Variant selection

- Display the highest-priority hydraulically eligible variant by default.
- Provide a dropdown to switch between available variants.
- Hide the dropdown when only one variant is available.
- Actual mechanical data, dimensions, pricing, rarity, BOM and stock must follow the selected variant.
- Do not combine commercial or inventory records between variants.

### Part D — Model Mapping and Data Protection

#### D1 — Existing models

Map existing models by exact model identity, including suffix.

Preserve:

- Existing model IDs.
- USD, RMB and MYR prices.
- Rarity.
- BOM.
- Stock quantities and batches.
- Pricelist Link configurations.
- Stock movements.
- Reservations.
- Historical quotations.
- Existing relationships.

Replace only the intended engineering data using V2.2.

#### D2 — New models

Include all new models from the authoritative V2.2 source, including ES 100-26H and ES 100-32H.

Ensure ES 100-26G is retained.

Previously identified V2.2 hydraulic coverage:

- 38 two-pole hydraulic models.
- 42 four-pole hydraulic models.
- Total: 80 hydraulic model/speed records.

Verify these counts against the actual Excel source.

Do not confuse hydraulic model/speed records with unique commercial catalogue models.

New unmatched models must have:

- Independent model identity.
- Correct engineering data.
- Blank/unconfigured pricing.
- Unconfigured BOM.
- Zero initial stock.
- No automatic inheritance of another variant's commercial data.

#### D3 — Dimension mapping

Apply globally to applicable ES models:

- G variant: use its own dimension data.
- H variant: follow the corresponding Nil suffix model dimensions.
- Nil variant: use its own dimension data.

Dimension sharing must not result in commercial or stock data sharing.

Report any missing dimension data that cannot be resolved through this approved rule.

#### D4 — Historical quotation protection

Opening, reprinting or cloning historical quotations must preserve their original saved engineering and commercial data.

New quotations and manual pump reselection must use the updated V2.2 engineering data.

Do not automatically recalculate historical quotations.

### Part E — Acceptance Requirements

Mandatory reconciliation:

- Engineering data reconciliation.
- Model identity reconciliation.
- Head and Flow multiplier validation.
- Flow unit conversion validation.
- Efficiency, absorbed power and motor HP validation.
- Variant priority and switching validation.
- Dimension mapping validation.
- Price reconciliation.
- Rarity reconciliation.
- BOM reconciliation.
- Stock quantity and relationship reconciliation.
- Historical quotation protection.
- Regression testing.

Acceptance requirements:

- No unintended price changes.
- No unintended rarity changes.
- No lost stock quantities or relationships.
- No duplicated existing models.
- No critical commercial or engineering regressions.

### Part F — Velocity Limit

#### F1 — Applicable series

Apply only to:

- ES
- ISO
- HSC

All other series must remain unchanged.

#### F2 — Velocity calculation

Maximum discharge velocity: 10.33 m/s.

Use the nominal pump discharge connection diameter.

Q_limit (m³/hr) = 10.33 × π × (D_metre² / 4) × 3600

Use the correct flow units internally.

Apply at all supported operating speeds.

#### F3 — Revised operating envelope

Do not simply apply a vertical flow cut to every impeller.

Generate the original hydraulic curves using the approved engineering calculation methods first.

Determine the original maximum flow of each reference impeller.

Starting from the largest impeller, identify the first reference impeller whose original maximum flow does not exceed the velocity limit.

Use the following interpolation anchors:

- Largest impeller: maximum allowable flow determined by the velocity limit.
- First reference impeller within the velocity limit: its original maximum flow.

Interpolate the maximum allowable flow linearly between these two anchors according to impeller diameter.

For intermediate diameter D:

Q_envelope = Q_reference + [(D − D_reference) / (D_max − D_reference)] × (Q_limit − Q_reference)

All smaller impellers below the reference impeller remain unchanged.

The final allowable flow must never exceed:

- Original hydraulic maximum flow.
- Velocity-constrained maximum flow.
- Applicable interpolated operating envelope.

Example:

| Impeller | Diameter | Original max flow | Revised max flow |
|---|---:|---:|---:|
| A | 300 mm | 130 | 100.00 |
| B | 290 mm | 115 | 96.67 |
| C | 280 mm | 105 | 93.33 |
| D | 270 mm | 90 | 90.00 |
| E | 260 mm | 80 | 80.00 |
| F | 250 mm | 70 | 70.00 |

Flow in m³/hr.

Impeller D is the first reference impeller within the velocity limit.

Do not use the smallest impeller as the interpolation anchor unless it is actually the first impeller within the velocity limit.

If the largest impeller is already within the limit, retain the original envelope.

Handle cases where no reference impeller is within the limit without division by zero, extrapolating hydraulic capability or allowing excessive velocity. Report the adopted fallback for review.

#### F4 — Hydraulic curve protection

The Velocity Limit changes the allowable operating envelope only.

Do not modify the original:

- Head curve.
- Efficiency curve.
- Absorbed power curve.
- NPSHr curve.
- Head and Flow multipliers.

Determine the head at the new maximum allowable flow using the existing hydraulic curve.

Show the unavailable portion of the original pump curve as grey dotted lines.

Exclude operating points outside the allowable envelope from valid selection results.

When Velocity Limit is unticked, restore the original hydraulic operating envelope.

#### F5 — Checkbox behaviour

Checkbox name: Velocity Limit.

- Default: Ticked.
- Save the user's last setting.
- Fixed limit of 10.33 m/s.
- Not user-editable.
- Remains active when the settings panel is collapsed.
- Hide the Velocity Limit checkbox for non-applicable series.

Ensure the setting is consistently respected by applicable pump selection routes and individual product curves.

#### F6/F7 — Top panel layout

Retain the existing V5.01.19 KeySelector design.

For ES, ISO and HSC, arrange the applicable top panel controls using five equal-width columns per row.

First row:

1. Material
2. Seal Type
3. Seal Material
4. Elastomer
5. Bare Shaft Pump

Second row:

1. Engine
2. Velocity Limit
3. Empty
4. Empty
5. Empty

Engine must be directly below Material.

Velocity Limit must be directly below Seal Type.

- Second row collapsed by default.
- Provide an Expand / Collapse arrow below the input panel.
- All input boxes must have identical width and height.
- All input values and checkbox labels must remain on a single line.
- No text wrapping.
- Preserve existing Cost, PDF, Assembly and Quote buttons.
- Preserve existing series-specific controls and functionality.
- Do not introduce unsupported controls into a series.

## 3. Bug 001 — ISO Configuration and Global Sorting

### 001a — ISO configuration sorting

Initial ISO configuration sequence:

1. CI / BR / SS / MS
2. CI / SS / SS / MS
3. CI / CI / SS / MS
4. CI / BR / SS / GP
5. CI / SS / SS / GP
6. CI / CI / SS / GP
7. SS304
8. SS316
9. Duplex 2205
10. Duplex 2507

Apply consistently across relevant modules.

### 001b — ISO model prefix

Display the ISO prefix consistently.

Example:

100-65-315 → ISO 100-65-315

Apply across relevant model displays, including KeyStock and Pricelist.

Do not create duplicate model IDs or break existing relationships.

### 001c — ISO left panel grouping

Product → B.G.Reich → ISO currently displays ES group names.

Correct the grouping to ISO.

Generate the grouping from the actual ISO catalogue rather than simply renaming an incorrect ES grouping.

### 001d — Global Configuration Sorting Management

Add Configuration Sorting under KeyStock → Dropdown Management.

Requirements:

- Applicable to all pump series.
- Independent sequence for each series.
- Drag-and-drop sorting.
- Move up/down controls.
- Centrally saved sequence.
- Global application across all users.
- Owner or authorised roles only.
- New configurations automatically appear at the bottom.
- One central sorting reference.

Apply the saved sequence across all relevant configuration displays:

- Product.
- Pricelist.
- KeySelector.
- KeyStock.
- Assembly.
- Quotation.
- Other applicable configuration dropdowns.

Reordering must never change the underlying price, rarity, BOM, stock or model associations.

## 4. Bug 002 — Missing BGJ and Global Series Integration

### 002a — BGJ

BGJ is available in Pricelist but missing from KeyStock Add Stock series selection.

Fully integrate BGJ into KeyStock using existing catalogue identities.

Support applicable:

- Stock receiving.
- Stock check.
- Pricelist Link.
- Configuration.
- Stock movement.
- Reservations.
- Stock history.
- Stock costing.

### 002b — Global series reconciliation

Check all existing stock-managed product series for missing KeyStock integration.

All stock-managed series must be available in KeyStock.

Newly introduced stock-managed series must automatically become available through the central catalogue integration.

Do not require a separate software build merely to register another stock-managed series.

Do not automatically include non-stock-managed services or unrelated product categories.

Preserve all existing model identities, pricing, rarity, BOM and stock records.

## 5. Bug 003 — ES Additional Configuration

### 003a — New ES configuration

Add:

CI / CI / SS / DS

Initially position at the far right of the ES Pricelist.

Requirements:

- Independent Price and Rarity fields.
- USD, RMB and MYR support.
- Applicable to all ES models, including new V2.2 models.
- Initial price blank, not zero.
- Initial rarity Many, following existing default.
- Available across relevant Product, Selector, Assembly, Quotation and KeyStock functions.
- Follow global configuration sorting.
- No automatic price inheritance.

DS is Cast Iron / Cast Iron / SS420 / Dynamic Seal.

The entered DS pump price includes the Dynamic Seal. Apply the existing pump pricing rules without a separate seal component, surcharge or selectable seal or elastomer options.

### 003b — Global sorting direction

The central vertical sorting sequence must also control horizontal Pricelist configuration columns.

Top = First in dropdown = Far left in Pricelist.

Bottom = Last in dropdown = Far right in Pricelist.

Apply to all relevant series.

Price and Rarity sub-columns must move together with their corresponding configuration.

Preserve all data associations using stable configuration identities rather than display positions.

## 6. Bug 004 — Searchable Location Input

Replace existing Location dropdowns throughout KeyStock with searchable inputs following the existing Model input concept.

Requirements:

- Instant filtering while typing.
- Partial matching.
- Case-insensitive search.
- Dropdown arrow to display all available locations.
- Clear button with red background and white X.
- Natural alphanumeric sorting.
- Single-line input.
- Consistent input height.
- Only existing registered locations can be selected.
- No accidental creation of new locations from free text.
- Apply globally to all KeyStock Location selection fields.

Preserve all existing location identities, stock quantities and relationships.

## 7. Global UI Requirements

- All input values and dropdown labels must remain on one line.
- No text wrapping inside input fields.
- Consistent input heights and alignment.
- Use existing approved UI components and styling.
- Delete and clear buttons must use red backgrounds with white X where applicable.
- Preserve existing approved layouts unless explicitly modified by this build.

## 8. Database Safety and Migration

Before any database changes:

- Verify the existing schema.
- Prepare a restorable backup.
- Prepare rollback procedures.
- Capture pre-migration reconciliation data.
- Preserve stable model and configuration identities.
- Use safe, repeatable migrations where applicable.

Do not reset, truncate or unnecessarily recreate existing production tables.

Perform post-migration reconciliation for:

- Prices.
- Rarity.
- Models.
- Configurations.
- BOM.
- Stock quantities.
- Stock batches.
- Locations.
- Reservations.
- Stock movements.
- Historical quotations.

Do not deploy or migrate production until the build, migration plan, backup and acceptance checks are ready for review and I explicitly authorise production deployment.

## 9. Testing

Perform focused automated and functional testing for every approved requirement.

Include:

- ES 2-pole and 4-pole selection.
- New ES model variants.
- Variant priority and switching.
- ES Head and Flow multipliers.
- Efficiency and motor HP.
- Velocity Limit enabled and disabled.
- ES, ISO and HSC velocity envelope.
- Intermediate impeller diameter calculations.
- Largest impeller already within limit.
- No reference impeller within limit.
- Multiple duty points and supported operating modes.
- Top panel expansion and collapse.
- Saved Velocity Limit preference.
- ISO model naming.
- Configuration sorting persistence.
- Horizontal Pricelist sorting.
- BGJ and other stock-managed series integration.
- New ES configuration.
- Location searching and validation.
- Historical quotation protection.
- Existing quotation and costing regression tests.

Do not report a test as passed unless it was actually performed.

## 10. Final Deliverables

Provide:

1. KeySuite V5.02.00 completed build.
2. Full source package following the existing project packaging convention.
3. Required database migration files.
4. Rollback instructions.
5. Concise release notes.
6. Acceptance and reconciliation report.
7. Bug-by-bug implementation status.
8. Outstanding issues, assumptions and untested items.

Use a concise final report.

Do not spend usage generating unnecessary documentation or repeating this entire specification.

Begin with the available V5.01.19 source and authoritative ES V2.2 Excel file.
