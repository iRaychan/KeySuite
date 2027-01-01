# V5.02.30 database change inventory

Migration `20270101210000_v50230_bpt_bmb_hsc.sql` adds 19 commercial models, 32 exact BPT/BMB configurations and four existing-series HSC rows. The HSC stock catalogue expands each through the six installed material/seal choices, for 24 HSC commercial configurations.

## Schema and data

- `ks_horizontal_pump_models` gains `capacity_l`. Its rating constraint requires kW and HP for pumps and rejects both for tanks. The allowlist admits BPT and BMB. BMB operating pressure can be null because the source has no value.
- `ks_horizontal_pump_configurations` admits BPT slot 0, exposed as `BPT:SKU`, and BMB slots 1 and 3, exposed as `BMB:M` and `BMB:T`. Its constraint rejects the nonexistent M option for BMB 25G7-3.
- `ks_horizontal_pump_rates` admits independent BPT and BMB currency settings. Neither price nor rate rows are seeded.
- `ks_hsc_catalogue` gets the four stable IDs. Existing HSC price overrides, currency settings and technical data are reused.

## Replaced definitions

| Workflow | Functions |
| --- | --- |
| Configuration identity and labels | `keystock.pump_slot_code_v50226`, `keystock.pump_model_name_v50226`, `keystock.catalog` |
| Catalogue and stock authorization | `keystock.horizontal_pump_in_scope`, `keystock.horizontal_pump_family_visible` |
| Stock receiving and configuration validation | `keystock.horizontal_pump_configuration_guard`, `keystock.receipt_configuration_v102` |
| Quick Stock catalogue variants | `public.keysuite_quick_stock_v50210` |
| Category and customer pricing | `keystock.category_rule_v50089`, `keysuite_staff.account_price_keys`, `keysuite_staff.customer_price_access` |
| Commercial source and cost protection | `keystock.horizontal_pump_check_commercial`, `keystock.dp_check_commercial`, `keystock.stock_audit_assembly_value` |

The existing Brand Mapping helper discovers the two families from the populated catalogue, increasing supported groups from 41 to 43. No RLS policies, function ownership, grants, price overrides, existing mappings, stock records or historical transactions are changed. The installed receipt-status and Stock Valuation functions are protected by definition checks. Existing HSC material codes come from its installed catalogue and price-override constraints.

The migration checks installed prerequisite definitions and constraints before changes. It runs in one transaction and defines each changed function once with body validation enabled. Preflight and postflight report actual hosted ledger IDs, protected function ownership and grants, RLS and trigger fingerprints and digests of prior catalogue and mapping records.
