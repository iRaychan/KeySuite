# V5.02.28 database change inventory

The migration extends the checked V5.02.27 production schema. V5.02.26 catalogue, receipt-status and corrective migrations are prerequisites. This is one atomic transaction, with the exact inspected definition fingerprint required for each replacement.

| Area | Objects |
| --- | --- |
| Catalogue tables | `public.ks_horizontal_pump_models`, `public.ks_horizontal_pump_configurations`, `public.ks_horizontal_pump_rates` |
| Scope and settings | `keystock.horizontal_pump_in_scope`, `keystock.horizontal_pump_family_visible`, `keystock.category_rule_v50089`, `keysuite_staff.account_price_keys`, `keysuite_staff.customer_price_access` |
| SKU and stock | `keystock.pump_slot_code_v50226`, `keystock.pump_model_name_v50226`, `keystock.horizontal_pump_configuration_guard`, `keystock.receipt_configuration_v102`, `public.keysuite_quick_stock_v50210` |
| Commercial | `keystock.horizontal_pump_check_commercial`, `keystock.dp_check_commercial`, `keystock.stock_audit_assembly_value` |
| Reporting | `keystock.reporting_v50205` via the existing `public.keysuite_stock_reporting_v50205` wrapper |
| Private migration evidence | `keystock.v50228_function_baseline` with RLS and no public, anonymous or authenticated table grants |

The catalogue adds 23 models and 41 configuration slots. BSS allows unspecified pressure under a constraint that keeps pressure mandatory for the existing series. Existing catalogue choices and receipt logic consume the extended slot helpers. No stock, price, rate, reservation, customer or staff records are seeded or rewritten.

The reporting RPC returns a tenant-scoped snapshot. Its valuation branch groups physical stock by actual supplier, exact stock configuration and acquisition cost. The separate stock-cost gate protects numeric valuation, per-cost details and the missing-cost breakdown. The report keeps the existing physical quantity definitions and series-level rounding.

The migration compares existing and final ACLs and owners, preserves current RLS policies, and checks the receipt-status wrapper. Global B.G.Reich wildcard authority continues through the existing selection-scope check. The explicit Owner rule covers the four newly added families only. Customer price authority remains a separate server-side check.

## Bug 001 forward migration

`supabase/migrations/20261230233000_stock_valuation_export_model.sql` adds `export_model` to authorized valuation detail rows while retaining the original `model` field. It replaces only `keystock.reporting_v50205(text)`, verifies the existing function owner and grants, and leaves the public wrapper, other functions, tables, policies and business rows intact.

Production recorded this migration as `20261230163416_stock_valuation_export_model`. The applied file SHA-256 is `dd5b6c85e072e69192774cd7d1f7e644413fc3039fa565bc7d5f01a758d040b7`.
