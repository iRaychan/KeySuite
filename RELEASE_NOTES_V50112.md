# KeySuite V5.01.12

Built from the supplied V5.01.11 FULL archive, SHA-256 `ab48559b32bcb61de4a59815f870f24a90017eba8dcdcfccc90ae8f8d49adc87`.

- Quick Pump Selection checks USD, RMB, MYR and eligible STOCK for the exact model and configuration before it labels a result Cold Item. Selling-price rules and quotation access continue through the existing commercial checks.
- KV Product, Price List and KeyStock catalogue support two new KV 20 entries and 17 new KV 100 entries. All use the existing KV series and price columns. The migration inserts new catalogue rows with zero default prices and Common rarity.
- KV 20-30-1 and KV 20-40-1 need an approved impeller mix or a model-specific curve. The KV 100 workbook curve row is blank. All 19 new entries are catalogue-only with Curve disabled in Product. They can use the existing complete-package Assembly and Quote routes once an authorized price source is available. Automatic bare-shaft deduction requires verified motor specifications. Existing manual pricing authorization still applies.

The [workbook comparison](KV_WORKBOOK_COMPARISON_V50112.md) lists all 19 models, source rows, known specifications and missing hydraulic inputs. The [regression report](REGRESSION_V50112.md) distinguishes verified local behavior from blocked or untested workflows.

Deployment and production migration await approval.
