# KeySuite V5.01.04 — Engine integration

This local build starts from the supplied V5.01.03 FULL archive, SHA-256 `30b904ed584aa5f36e293859434da8057d20e10a73638a101029f4f4e37f12ad`.

- **Product → B.G.Reich → Engine** lists Air Cooled and Water Cooled engines by model and actual RPM. Engine is a peer of Motor, in the alphabetical order requested by the written brief.
- **Price List → Engine** maintains separate USD, RMB, MYR, rarity and rate details. Stock reads eligible KeyStock batches. **Price List → Baseplate → Tank Size Prices** maintains five independently editable RM inputs.
- **Category → Engine** shares one pricing rule across cooling types. Commercial calculations use the existing pricing service and Role/Staff scope.
- **Pumpset → Motor** holds one driver. Engine-specific records retain type and catalogue ID in assembly pricing metadata. The Engine model can be replaced from Product or within the BOM. Engine uses its actual RPM and verified shaft size when checking Flexible Coupling.
- The Engine toggle is shared by the ES and ISO Selector, Quick Selection and Product Curve frames. Engine curve exports include only the performance page. Commercial quotation templates retain their cover and item pages.

## Data needed before complete Engine pumpset quoting

The catalogue lacks all Engine shaft diameters and weights, all Air Cooled tank mappings and prices, and all five initial tank prices. These fields remain unavailable. Missing shaft fit or required Baseplate costing blocks a complete priced Engine pumpset. The BGJ assembly can retain an Engine draft. BGJ needs verified Engine baseplate rules and pump dimensions before offering a complete priced set. The approved zero shaft-height difference is an estimating assumption.

Raw Engine and tank price rows require costing access. A role allowed to quote without access to raw costs needs a server-calculated selling-price route before it can automatically quote Engines. The draft uses the existing client pricing engine for users with costing access.

## Database and rollout

`supabase/migrations/20261204135109_v50104_engine_catalogue.sql` is an additive local migration targeting the V5.01.01 commercial scope, V5.01.00 BGJ, and V5.01.03 release baseline. It creates the catalogue and protected price tables, adds independent multiplier columns, and extends existing commercial scope and KeyStock functions. It does not seed tank, RMB or MYR amounts. Complete the new Engine Category and permission configuration for each applicable account before use. A saved Fixed preference remains its existing snapshot. Validate assigned Engine keys and projected Live customers in staging when changes to Roles are approved.

Packages are for local review. GitHub and production Supabase were outside this release task.

See `ENGINE_IMPORT_V50104.md` and `REGRESSION_V50104.md` for data decisions, observed results and outstanding acceptance checks.
