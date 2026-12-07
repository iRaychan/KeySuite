# KV V1.6 workbook comparison

Source: 004 - KV 261208 - V1.6.xlsx. SHA-256 `12da2e522fe70d880e6fd9a0d31cf1f3bbee4f83e047030f7f74ce593aca1b00`.
Compared 321 workbook model rows against 297 V5.01.11 hydraulic catalogue records.
297 model names matched. Existing catalogue rows and curves were retained.

## New catalogue models

| Model | KV row | Motor kW | Motor HP | Stages | Weight kg |
|---|---:|---:|---:|---:|---:|
| KV 20-30-1 | 282 | 4 | 5.5 | 3 | 59 |
| KV 20-40-1 | 284 | 5.5 | 7.5 | 4 | 77 |
| KV 100-10-1 | 340 | 5.5 | 7.5 | 1 | 95 |
| KV 100-10 | 341 | 11 | 15 | 1 | 171 |
| KV 100-20-2 | 342 | 11 | 15 | 2 | 178 |
| KV 100-20-1 | 343 | 15 | 20 | 2 | 185 |
| KV 100-20 | 344 | 18.5 | 25 | 2 | 208 |
| KV 100-30-1 | 345 | 22 | 30 | 3 | 226 |
| KV 100-30 | 346 | 30 | 40 | 3 | 315 |
| KV 100-40-1 | 347 | 30 | 40 | 4 | 322 |
| KV 100-40 | 348 | 37 | 50 | 4 | 335 |
| KV 100-50-1 | 349 | 37 | 50 | 5 | 341 |
| KV 100-50 | 350 | 45 | 60 | 5 | 415 |
| KV 100-60-1 | 351 | 45 | 60 | 6 | 421 |
| KV 100-60 | 352 | 55 | 75 | 6 | 523 |
| KV 100-70 | 353 | 55 | 75 | 7 | 530 |
| KV 100-80 | 354 | 75 | 100 | 8 | 649 |
| KV 100-90 | 355 | 75 | 100 | 9 | 655 |
| KV 100-100-1 | 356 | 75 | 100 | 10 | 661 |

The two KV 20 additions are the complete difference for that size. Both use DN50 (G2), 26 bar and 280 × 280 mm base dimensions. KV 100 uses DN100, 32 bar and 365 × 366 mm base dimensions. Heights and B1/B2/D1/D2 come from KV columns I–N. KV Dimension columns F and K supply the base dimensions. Existing packaged drawings cover both groups. The workbook's D column displays “-” for these models.

## Hydraulic data required for release

- KV Data row 14 supplies the existing KV 20 full and medium head and efficiency samples, NPSHr, flow, and shutoff power per impeller. The new KV 20 rows both show the unsuffixed model number in Model2 and give only total stage count. They do not identify the impeller mix for the new suffixes. V5.00.41 previously documented the same issue for other suffix models. A mix or a model-specific curve is required for each new KV 20 entry.
- KV Data row 20 has a KV 100 heading and empty performance cells. KV 100 flow, head, efficiency, NPSHr, shaft or shutoff power, rated speed, and applicable impeller mixes are absent.
- The new rows have motor kW and HP. Commercial displays omit unverified motor speed, pole, voltage and efficiency details for catalogue-only models.
- The Material tab supplies seal and elastomer labels. The release uses the existing five KV price columns. It initializes prices to zero and rarity to Common. The workbook includes no source prices for the added models.
- All 19 entries are catalogue-only. Product Curve, Performance Curve PDF and duty-based Selection require the missing hydraulic inputs.

## Differences in existing records

The following differences were observed in shared fields. None was imported.

All compared specification values matched.

All populated baseline curve fields compared in KV Data matched.

## Remaining workbook entries

Out-of-scope model names were excluded from this incremental update. The workbook-only entries outside KV 20 and KV 100 number 5.
