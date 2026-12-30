# KeySuite and KeyStock V5.02.28

1. BSV MA descriptions now end with the separate line `* with Float switch *`. The existing BSV configuration generator supplies the description for new Assembly and Quotation items. Saved descriptions stay in their historical snapshots.
2. Added BKP-A, BPF, BSS and JET as independent complete-pump series. Their 23 base models and 41 exact configurations use the existing Product, Pricelist, commercial authority, costing and KeyStock paths. BSS G and F share BSS currency settings. Source prices and foreign-currency factors start unset.
3. Stock Summary opens in Series view and offers Supplier view. Supplier groups use the receipt or lot supplier. The existing series-based valuation is the grand total in both views.
4. Stock Summary users with stock-cost authority can export selected Series, selected Suppliers, or All to Excel. Missing acquisition costs are blank, their quantities remain counted, and the workbook explains the exclusion. Every filename uses Malaysia local time.
5. The repackaged migration applies all text edits to each stored function before compiling its replacement. The isolated database test now keeps PostgreSQL function-body validation enabled during the migration.
6. Bug 001 simplifies the Stock Valuation Excel Model column in Series, Supplier and All exports. The forward migration adds a display label from the recorded model and configuration. Inventory rows, values, permissions, workbook layout and stock search behavior are unchanged.

See the acceptance report for coverage and the upgrade guide for the production approval gate.
