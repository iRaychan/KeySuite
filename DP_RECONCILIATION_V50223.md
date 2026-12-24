# DP workbook V1.1 reconciliation

| Active series | V5.02.22 | V5.02.23 | Evidence |
| --- | ---: | ---: | --- |
| DPV A | 14 | 14 | Master sheet vertical DPV A rows |
| DPV B | 29 | 30 | Master sheet row 28 adds DPVF 4/20B. Row 29 specifies DPVCF for 6/2B. The approved commercial name updates the existing row. |
| DPHM | 1 | 1 | Existing approved commercial designation maps to the Master sheet DPH row. |
| DRV | 1 | 1 | Its existing configuration remains in place. |
| HU2 | 0 | 1 | Master sheet row 50 supplies motor rating. The approved series, electrical phase and manifold sizes supersede shorthand values in that row. Description B40:C48 supplies the component structure. |
| Total | 45 | 47 | Master's 47 model entries and the approved catalogue changes agree. |

The Product Panel and Pricelist sheets omit DPVF 4/20B and still label DPVCF 6/2B as DPVF 6/2B. All Pricelist numeric price cells are blank. The migration inserts no source prices. Default MYR rarity uses the existing Fixed behavior. Per the specification, the HU2 system has two 4 kW / 5.5 HP motors, 415 V three-phase supply, G1½ pump ports and G2½ manifold ports. The model stores one catalogue and stock identity, `HU2:dpve-15-4b`, with configuration `DPVE:3Ph`.

The existing model key `DPV_B:dpvf-6-2b` remains stable. The inspected database had no matching items, configurations, direct mappings, model-level stock codes, DP prices, live or archived quotations, or assembly source records using that key. Stock positions, lots, serials and reservations depend on existing item/configuration records, so the release does not migrate those records. The migration rechecks before changing the catalogue and refuses to relabel physical inventory. Saved quotation documents and movement history are left in place.
