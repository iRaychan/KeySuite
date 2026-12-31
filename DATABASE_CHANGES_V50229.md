# V5.02.29 database change inventory

The migration extends three existing CHECK constraints on ks_horizontal_pump_models, ks_horizontal_pump_configurations and ks_horizontal_pump_rates to admit BWD. The slot constraint allows only phase 1. It inserts three catalogue models with three exact slots. There are no new database objects, price or rate seeds, stock writes or mapping seeds.

| Area | Replaced functions |
| --- | --- |
| OEM mapping | keysuite_staff.oem_price_groups, public.keysuite_save_oem_series_mapping_v41503 |
| Staff and customer pricing | keysuite_staff.account_price_keys, keysuite_staff.customer_price_access |
| Stock scope, identity and receipts | keystock.horizontal_pump_in_scope, keystock.horizontal_pump_family_visible, keystock.horizontal_pump_configuration_guard, keystock.receipt_configuration_v102 |
| Cost and commercial authority | keystock.category_rule_v50089, keystock.dp_check_commercial, keystock.horizontal_pump_check_commercial, keystock.stock_audit_assembly_value |
| Quick Stock | public.keysuite_quick_stock_v50210 |

Each replacement validates its installed source definition and compiles only after all edits. The transaction checks existing owners, grants and definer flags and preserves RLS policies. Catalogue, pump naming, simplified stock valuation and receipt-status functions are guarded and kept intact. BWD uses the existing valuation model/configuration join.

Read-only production preflight observed V5.02.26 correction 20261229150341, V5.02.27 20261229170541, corrected V5.02.28 20261230153059, and export labels 20261230163416. All 18 guarded source definitions matched. Production had 28 existing mapping rows.
