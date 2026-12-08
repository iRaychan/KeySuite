# KeySuite V5.01.13

This local review build uses the supplied V5.01.12 FULL archive. The upgrade replaces only the paths in the modified-files manifest.

- KV product rows use the existing compact layout, and only the selected series is highlighted. The V1.7 workbook supplies tank sizes for 27 series. Systems with verified shut-off head use the matching tank capacity, existing pressure compatibility, and existing Price List costing.
- System tank descriptions use capacity, pressure, recorded approval and quantity. KV descriptions display both connection sides and include the motor specifications present in the selected configuration.
- Manifold takes pricing types from the Price List. Mixed base components use their own rarity. The calculation uses the existing highest enabled complete source, calculates shared commercial charges once and shows the resolved type in the price summary.
- Quick Pump Selection waits for customer settings in the background and keeps Flow and Head editable. Category search matches the full name and the category list scrolls inside the editor height on desktop.
- Quotation History shows pending deletion immediately and reconciles uncertain responses by internal ID and reference. The prepared migration replaces broad lookups with a targeted RPC and summary indexes. The original endpoint remains available for V5.01.12 rollback.

KV 100 is catalogue-only because V1.7 supplies no performance series or shut-off head. Its 100 L tank recommendation is displayed, and a compatible pressure rating requires a verified shut-off head. The two new KV 20 model variants still require manufacturer impeller mixes. The hosted GWS catalogue has no JKKP approval field, so a missing approval value is omitted from the generated description. See the reconciliation and regression reports for the remaining validation.

This package was built and tested locally. Production checks were read-only.
