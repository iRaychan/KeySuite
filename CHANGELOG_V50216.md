# KeySuite V5.02.17 package — Phase 003 Bugs 002 and 003

- BHI and BSI receiving use one material-and-phase configuration dropdown in the upper form and in each row, following BFI's defaults and inheritance.
- The database validates one stock variant per existing SKU. Mechanical Seal and Elastomer remain commercial selections. Valuation uses the original acquisition cost.
- Product, Quotation and stock-based pricing resolve the physical SKU regardless of the selected seal and elastomer. Quotation descriptions and Costing Audit retain the commercial selections and their adjustments.
- The separate non-serialised Stock Out void correction is carried in the optional directory with its original SQL intact.
