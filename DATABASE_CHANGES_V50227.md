# V5.02.27 database inventory

The production baseline includes the 13 functions verified after hosted migration `20261229150341_v50226_complete_pump_functions`. This release applies one forward migration.

- Extends the horizontal pump family, phase slot and rate constraints for SLK. Inserts exactly eight models and eight single-phase slots. Staff and customer rows, price defaults, RLS policies, existing function grants and receipt-status RPC definitions are preserved.
- Stores previous and installed function definitions in the private, RLS-enabled `keystock.v50227_function_baseline`. Each replacement checks the baseline and exact patch anchor before executing.
- Updates `keystock.category_rule_v50089`, `keysuite_staff.account_price_keys`, `keysuite_staff.customer_price_access`, `keystock.horizontal_pump_in_scope`, `keystock.horizontal_pump_family_visible`, `keystock.horizontal_pump_configuration_guard`, `keystock.receipt_configuration_v102`, `keystock.dp_check_commercial`, `keystock.stock_audit_assembly_value`, `keystock.horizontal_pump_check_commercial`, `keystock.catalog`, and `public.keysuite_quick_stock_v50210`.
- Retires stock identity `CHC_G2:CHCP0316` from the active catalogue and adds an exact receipt guard. The transaction stops on active stock, reservations or incomplete inventory linked to the identity. It retains C4/G1 and leaves source prices, historical quotations, serials, stock movements and configurations on their existing identities.
- Configuration-aware text search runs on the already-authorized client data and adds no database endpoint or per-model request.
