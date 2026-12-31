# V5.02.29 acceptance

Status: local release candidate. Production migration and deployment remain pending.

| Requirement | Status | Evidence |
| --- | --- | --- |
| 001a Root cause and eligible price groups | PASS | Installed save RPC delegates to a stale 22-group server list. Isolated PostgreSQL executed the real RPC to create, edit and reload all 41 eligible groups, including DRAINAGE and BWD. |
| 001a Authorization and existing mappings | PASS | The save RPC denied a restricted tester and foreign-company brand. No mappings are seeded. A read-only production baseline recorded 28 existing rows. Compare mapping digests around any approved migration. |
| 001a OEM commercial guard | PASS | Isolated SQL accepted an exact mapped BWD only after staff and customer authorization. It denied the same model when the prefix mapping did not apply. |
| 001a OEM Product, Cost, Assembly, Quotation and PDF end to end | NOT TESTED | Requires authenticated staging with applicable active mappings and approved test prices. |
| 002a Default and alternate seal descriptions | PASS | Ran ES, ISO, SO and HSC Product description generators and the Assembly formatter with default Carbon Ceramic/Viton, Silicon Carbide/EPDM, Tungsten/NBR, missing elastomer, and gland packing. No separate seal lines or mutation of the Assembly pricing source. |
| 002a Integrated Pumpset, System, Quotation, PDF, costing and historical replay | NOT TESTED | Generator tests cover formatting. Native authenticated workflow, actual commercial costing and historical snapshot replay remain open. |
| 003 Workbook and exact catalogue | PASS | Exact migration returned all three BWD models/specifications and one slot each. Real constraint and receipt code rejected phase 3. |
| 003 Product and Pricelist design | PASS | Automated WebKit rendered all three BWD models and the 41 V5.02.28 variants. Checked exact visible power/port lines, 1 Phase, reserved Curve position, shared action widths/heights and colours, with empty source price inputs. |
| 003 BWD description and complete-pump handling | PASS | Checked the real description generator against the approved BWD text. Existing complete-pump routing is reused. No motor or pressure-switch component is seeded. |
| 003 Customer pricing and exact stock identity | PASS | Isolated test covered Owner/wildcard, partial-scope refusal, separate customer pricing access, stable exact receipt identity and the simplified BWD stock valuation label on a synthetic lot. |
| 003 Full stock lifecycle, pricing maintenance, commercial persistence and PDF | NOT TESTED | Stock Card, reservations, movements, serial numbers, incomplete stock, returns, cannibalisation, price/multiplier writes, Assembly, Pumpset, System, Quotation History and PDF require integrated staging. |
| Regression | PASS | Exact SQL preserved all prior slot rows, including BGH 75 and all 41 recent variants. JET/Plurijet matcher is unchanged. Series, Supplier and All passed the inherited workbook checks. A deliberate failure after the migration DDL rolled back the tested changes. |
| Native Safari V5.02.29 and production acceptance | PENDING APPROVAL | The candidate browser test used automated WebKit. No candidate production migration or deployment was executed. |
