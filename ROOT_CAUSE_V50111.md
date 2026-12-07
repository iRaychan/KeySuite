# KeySuite V5.01.11 root-cause investigation

## Bug 001

The HSC curve is hosted in the shared ES selector document but uses its own iframe. V5.01.10 registered an HSC-specific listener in `hsc.js` alongside the listener in `app.js`. A single HSC `KEYSUITE_ADD_SELECTION` message went to both listeners. The HSC route transferred the item correctly. The application listener did not recognize the HSC iframe and fell into the CHC route. That route constructed a Vertical Multistage Pump with a 2-pole motor and repeated the first connection size. Its unrelated source-price failure opened the manual dialog.

The app now owns the selector transfer and routes a same-origin HSC iframe message directly to HSC. A transfer from the same source is held while its current action is pending. HSC uses its saved catalogue dimensions and the selected price configuration. It carries the selector payload, required duty and actual operating point to the existing pumpset builder. The builder assembles the selected driver, baseplate and coupling and continues to own final BOM pricing. The draft Quote action also rejects concurrent transfers of the same draft.

## Bug 002

The standalone Baseplate form used an undefined checkbox class. It inherited a full-width input and a block label, causing the text to fall on a separate line. The shared ES/ISO form now uses an inline flex label with a natural-width checkbox and centered text. No calculator file changed for this fix.

## Bug 003

HSC was already registered in the product registry, role authority and V5.01.07 database definitions. V5.01.01 checks both role scope and the customer's saved `price_keys`; V5.01.07 adds HSC to the shared server series catalogue. The customer editor saves individual keys. Its All Series checkbox is derived from the count of checked rows, so the displayed partial state cannot distinguish a newly added row from a deliberately unticked row.

The shared client resolves HSC as a hydraulic series even in the registry fallback. HSC uses its own group regardless of unrelated screen context, and reuses the existing authorization function at price and transfer boundaries. Live staff-linked customers keep the existing role-derived projection. Fixed customers keep their stored selections. No data migration was created. Please confirm separately if new series should automatically inherit access under fully ticked or partially ticked customer brands, and how deliberate exclusions should be distinguished.

## Bug 004

Manifold and System previously shared the same description formatter. The generic commercial renderer could prefix the first line with a brand and append the model. The standalone calculator had Tank Fitting, which is a priced fitting and does not specify a pressure tank's rating or quantity.

Manifold Only now builds its separate description from the resolved header, construction material, configured accessories and an optional selected pressure tank. The generated component item bypasses generic brand/model decoration while retaining its model and pricing source. The existing System manifold description and separately priced System tank use their original paths. Saved descriptions and historical sealed quotations remain snapshots.
