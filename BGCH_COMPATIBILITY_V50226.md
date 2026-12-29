# BGSH to BGCH compatibility

The amended BGCH V1.1 workbook has SHA-256 `ca62f50142b290be34af6450896f1a867de82630f08d9eacfcfd43f23c658294`. BGCH!B4:K4 identifies BGCH 2-5, 0.55 kW, 0.75 HP, 10 bar maximum, 5 bar inlet, G1 inlet and outlet, five stages and 22 kg. Pricelist row 4 permits only single-phase and defaults to Many. Description rows 4–7 specify SS (CI Connection), 240 V / 1Ph / 50 Hz and 2 Pole.

Read-only production checks found zero BGSH stock items, configurations, movements, model Stock Codes, source price rows and multiplier rows. They found zero explicit staff scope keys and one customer price assignment. Take fresh counts before applying any migration. The local migration refuses any BGSH stock item, configuration, or movement, pending verification of the physical product.

The catalogue keeps immutable model ID `bgsh-2-5` as it moves under the active BGCH family. The configuration and price foreign keys cascade the family change, and the migration moves currency rows, model Stock Code keys, and exact staff/customer assignments. A category rule is copied to BGCH where an explicit BGCH rule is absent. Existing BGH records are untouched by the SQL updates. No historical quotation or stock event is rewritten. Existing saved BGSH source snapshots retain their prior designation and are checked against the active BGCH authority when the existing save path requires validation. End-to-end authenticated historical quotation reopen, edit, copy and revise remain to be verified.

The isolated fixture verified refusal with a legacy inventory record, and preservation of a test source price, multiplier, Stock Code, customer price key, category rule and explicit role assignment. No live reclassification was performed.
