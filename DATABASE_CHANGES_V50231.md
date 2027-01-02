# V5.02.31 database inventory

The read-only production preflight matched 23 installed function definitions and authorities, six existing constraint definitions and V5.02.30 ledger entry 20270101133137. Production had five BPT configurations, 27 BMB configurations and the four HSC additions. The four V5.02.31 families had no seed records.

## Schema

- ks_horizontal_pump_models adds a PM-only maximum RPM field and extends the family and model code constraints.
- ks_horizontal_pump_configurations adds a workbook default rarity and exact slot rules.
- ks_horizontal_pump_rates recognizes the four families. Model price and rate rows are absent from the seed.
- ks_vertical_seal_prices_v50231 imports six verified size-group defaults. RLS restricts reads to users with series access and cost or Pricelist authority. Writes require full Pricelist authority in the user's company. Workbook defaults are outside tenant writes.

The vertical material slots use the documented connection on the model. Seal and elastomer selections are commercial attributes.

## Replaced function definitions

- Catalogue and stock projection use keystock.catalog, keystock.pump_slot_code_v50226, keystock.pump_model_name_v50226 and public.keysuite_quick_stock_v50210.
- Scope and receipts use keystock.horizontal_pump_in_scope, keystock.horizontal_pump_family_visible, keystock.horizontal_pump_configuration_guard and keystock.receipt_configuration_v102.
- Commercial validation uses keysuite_staff.account_price_keys, keysuite_staff.customer_price_access, keystock.category_rule_v50089, keystock.horizontal_pump_check_commercial, keystock.dp_check_commercial and keystock.stock_audit_assembly_value.

The migration compiles each complete definition once. The postflight verifies function grants and owners. Existing stock triggers, row policies and the corrected valuation projection consume the updated stock functions. The global Brand Mapping registry discovers the new families from the catalogue.

The isolated database test forced a late failure and confirmed rollback. The exact migration then compiled, seeded the four families and refused a second application. Read-only baseline and verification queries compare existing catalogue records, prices, rates, mappings, RLS and stock trigger fingerprints.
