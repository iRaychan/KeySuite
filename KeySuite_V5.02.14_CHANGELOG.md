# KeySuite V5.02.14 Phase 02

- KeyStock validates the exact BSI seal and elastomer against the approved SKU at the common configuration table. The existing receipt route supports the BSI catalogue.
- B.G.Reich All Series assignments include BSI. Explicit assignments stay scoped to their selected series. Live-linked customers inherit the linked staff profile’s current BSI authority. Explicit customer preferences require BSI approval.
- BSI quotation creation and commercial changes require Costing and Quotation authority together with the existing staff, customer and exact configuration checks. Authorized Price List staff can maintain BSI source prices using their existing permissions.
- BSI quotation history keeps the commercial line, selling price, quantity and delivery information. The recorded costing source is kept separately and opened through the existing Costing Audit interface. Stock acquisition evidence requires the separate stock-cost permission.
- Before-use rollback checks persistent BSI references and verifies the function definitions, owners and grants involved in reversal.
- The approved BSI and BSIN catalogue contains 53 base models and 198 complete-pump SKUs. Single-phase models go through 3 HP, three-phase names end in T, source prices begin unset, and the default rarity is Many. The Product layout, material-specific Price List, Stock Codes and Quick Stock Check are carried forward.
- BSI curves, automatic Assembly, engineering selection, dimensional drawings and technical PDFs remain deferred.
