# V5.02.31 workbook reconciliation

| Series | Base models | Configurations | Reconciliation |
|---|---:|---:|---|
| Pool | 13 | 18 | 5 M and 13 T |
| PM | 12 | 12 | 11 single phase and 1 three phase |
| CHCA | 398 | 1,194 | Matching engineering and Pricelist rows |
| Movitek | 38 | 114 | All master rows match after label normalization |
| Total | 461 | 1,338 | Four independent price groups |

## Pool and PM

- Pool engineering sheet D14 stores XL Pool 655 HP as an Excel date. The import uses the approved 5.5 HP and the workbook’s 4 kW.
- The Pool Pricelist rarity columns establish five single-phase and 13 three-phase products. Pool 400 and XL Pool use three phase only. Source prices are blank.
- PM engineering sheet row 24 identifies SIL 100-32PM as three phase at 15 kW, 20 HP and 3500 RPM. PM Pricelist row 15 has Common rarity and a blank price under a single-phase heading. The import applies Common to the three-phase SKU. The other 11 products use Many.

## CHCA and Movitek

- CHCA has 402 Pricelist records in each currency sheet. CHCA 32-15, CHCA 32-15-2, CHCA 32-16 and CHCA 32-16-2 lack engineering-master rows. They and their 12 potential material entries were excluded. The 398 matching rows are unique and have three material rarity values each.
- Movitek's master retains CHCA group names in its comparison column. Its RMB Pricelist retains CHCA names and both currency sheets retain CHCA material headings. Exact numeric model suffixes link to the Movitek master and to Movitek, MovitekS and MovitekN.
- Both vertical Pricelists contain zero price placeholders and blank rate cells. The release leaves source prices and editable USD/RMB multipliers unset. MYR and Stock Cost factors are 1.
- CHCA seal size groups are 1–5, 8–20, 32–90, 120–200 and 320. Movitek 10 and 15 map to the supplied 8–20 size group. Each family has its own saved seal settings.
- The workbooks support Standard construction, Stainless Steel 304 and Stainless Steel 316 labels. The standard alloy breakdown and individual component alloys for the stainless versions are unspecified.
- Each catalogue model/material pair has the documented master connection. The selector can filter by that connection. The source does not establish extra round/oval flange stock configurations.
- CHCA 320-2 has a zero inlet-pressure entry. The importer leaves inlet pressure unset and preserves the recorded 10 bar maximum working pressure.
