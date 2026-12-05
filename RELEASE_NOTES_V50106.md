# KeySuite V5.01.06 · Phase 003

Local corrective build based on the supplied V5.01.05 FULL archive, SHA-256 `ee4031690c590c7b5703dd7a43baba6ee3b18498786ddc7e2c99f5f93060e9df`.

## 001 · Engine quotation authorization

The shared quotation check validates every priced BOM component. It previously resolved the brand using generic item and application context. An Engine stored in the Motor BOM section could depend on an implicit Engine brand at quote time, especially after leaving the originating Product page. The Engine now records its commercial price brand at handoff. The shared check resolves the Engine price group explicitly and can resolve the Engine catalogue brand for older BOM records with no brand snapshot. Standalone Engine products retain their selected selling brand. The associated pump brand is used for the existing pricing calculation. Engine quote access still requires the existing customer preference and user assignment for the applicable key.

## 002 · Engine recommendation

The following existing ES and ISO Motor rules use full-precision shaft power and the ratio of duty flow per pump to BEP flow:

| Duty flow as a fraction of BEP flow | Unrounded Motor requirement |
| --- | --- |
| Less than 0.82 | Duty shaft kW × 1.30 |
| 0.82 through 1.13 inclusive | Duty shaft kW × 1.20 |
| Greater than 1.13, when duty shaft kW × 1.10 covers end-of-curve shaft kW | Duty shaft kW × 1.10 |
| Remaining duties above 1.13 | Higher of duty shaft kW × 1.15 and end-of-curve shaft kW |

The hydraulic solver takes the highest unrounded requirement over the applicable duty points. Motor selection still chooses from the existing standard Motor table. Engine selection uses that same unrounded kW requirement ÷ 0.746 × 1.10 and selects the smallest compatible catalogue Engine rating that covers it. At equal HP the existing compatibility ordering prefers the water-cooled choice. A manually selected Engine below the calculated requirement is highlighted red. The existing Motor undersize threshold uses applicable pump BHP.

## 003 · Pump operating speed and Engine rated speed

Engine mode previously called the flexible-speed solver using the Engine catalogue's rated RPM and substituted the resulting curves. Both modes now use the same pump result and chart code. The Engine rated RPM is recorded separately in the payload and remains in the Engine field and driver description. Assembled Engine quotations retain the pump duty and export data, and technical PDF restore reads the saved Engine ID and pump settings. New Engine technical reports retain the single performance-page rule.

## 004 · Driver safety factor

The ES and ISO HP options now use the highest applicable unrounded per-pump duty BHP to calculate `(driver HP − pump BHP) ÷ pump BHP × 100`. Driver selectors display the result to one decimal place when the underlying shaft power is valid. The CHC and CR Motor selectors using the shared motor/stool control also expose SF from their existing duty BHP calculation. SF labels are confined to the inputs.

## 005 · Engine Baseplate costing

The standalone ES and ISO cards now offer Engine mode within their existing family pages. Engine Type, HP, RPM and Model are constrained to catalogue entries. The calculator uses the existing Engine frame and geometry function, supports manual dimensions and quantities, and shows the selected tank and its cost for water-cooled models. A manually chosen tank and values are saved on the current device for each user and family. Quotation and Assembly carry the configuration in their pricing source. A matching manually configured Baseplate can replace the automatically sized Baseplate in an Engine Pumpset BOM.

Each Price List has one shared C-channel table, separate Motor and Engine general inputs, and the existing shared tank prices. Engine inputs are stored as `engineGeneral` inside the existing family JSON alongside Motor `general`. The first successful Price List save captures independent values in that family. Until then, established Motor inputs initialize Engine costing as they did in V5.01.05. Missing ISO inputs that previously fell through to empty default rates require configuration, and explicit zero is preserved. Existing save and role checks are reused. The quoted Baseplate component includes the applicable tank once and records the tank internally. Missing water-cooled tank pricing leaves the fabrication cost visible and blocks the complete quote or System transfer.

## Release scope

The V5.01.06 UPGRADE applies over V5.01.05. The existing V5.01.05 Engine database migration is a baseline prerequisite. V5.01.06 adds no database migration or seed. Release output is for local review. See the regression report for the exact coverage and remaining checks.
