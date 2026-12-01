# KeySuite V5.01.00 staging preview

Baseline: the attached KeySuite V5.00.99 FULL ZIP, SHA-256 `739b9c77001e1cd26b4499d1aaeed5a826be6f42be9bdc1ccb7691e17474ed6b`.

- Staff-created customers now receive a Live link to the signed-in employee's Staff profile. The migration projects category, rates, fuel, margins and Price preferences into the existing pricing paths. The Owner can save a protected change as Fixed or restore the link to Live.
- The BGJ catalogue uses eight independent models with two material variants each. The existing motor, coupling, pricing and stock paths supply applicable component costs. The assembly dialog exposes incomplete selected components and prevents a priced quotation while any required cost is missing.
- B, BCP and BGJ use the standard Price List card. Price List tables use the same scrolling container for the header and data, including grouped headers and existing horizontal scrollbar controls.

## Test database setup

Review the SQL and apply it to an isolated copy of the V5.00.99 schema in migration order. The Staff inheritance migration requires the V5.00.95 Staff Profiles and V5.00.99 Staff Preference migrations. The BGJ migration requires the existing V5.00.98 B/BCP catalogue, pricing writer and KeyStock functions. Verify the effective category and Brand / Series permissions before quoting. Workbook prices are all zero and need authorised source prices before BGJ catalogue quotes can be produced.

The import candidate uses the attached `004 - BGJ 261201 - V1.0.xlsx` (SHA-256 `acc81cb5c2a2e666fb0853c3597afd0155e031c6b4decb737c42fafadd6875f8`). The brief specifies `V1.0(1).xlsx`. Confirm the attached file is that revision, or supply the revised file and reconcile the catalogue before sign-off.

## Outstanding

- BGJ baseplate sizing and costing are on hold. Pulley & Belt sizing and costing await the approved pulley diameters, speed ratio, belt type, quantity and costing rules. The assembly preview supports those selections and their wording. An incomplete configuration cannot be handed off as a priced quotation or pumpset.
- A full authenticated staging pass still needs to cover Live and Fixed customers across all application entry points, including browser-to-Supabase writes, System/BOM and quotation revisions.
- Existing customers were left independent. MK / AAA was verified with synthetic test records. Establishing the history or intent of a pre-existing customer is a separate data review.

See `ROOT_CAUSE_V50100.md`, `REGRESSION_V50100.md` and `MODIFIED_FILES_V50100.txt`. The release packages are for testing. No deployment, production migration or production data update was performed.
