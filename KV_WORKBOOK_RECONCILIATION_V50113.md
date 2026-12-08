# KV V1.7 import reconciliation

Source workbook SHA-256 is `661b5c80e6b224f5b9e8035a4496749bc81aad6ecffaf8b4e9c52675ffee1d5a`. Typed, cached workbook values were read from the supplied file. `FQ` is column 173.

The workbook contains 321 named model rows. All 316 packaged model names match their workbook motor kW, HP, maximum operating pressure, connection, stages, B1, B2, height, D1, D2 and weight. Of these, 297 have existing registered curves and 19 are catalogue-only. No new product IDs or catalogue rows are needed. Five workbook-only entries are outside the approved model scope (`KV 8-20-2`, `KV 10-20-2`, `KV 12-20-2`, `KV 15-10-1`, `KV 15-190-1`).

| Workbook location | Finding |
| --- | --- |
| KV Data E4:E14 / FQ4:FQ14 | KV 1, 2, 3, 4, 5, 8, 10, 12, 15, 16, 20 at 24 L |
| KV Data E15:E16 / FQ15:FQ16 | KV 28 and 32 at 35 L |
| KV Data E17:E21 / FQ17:FQ21 | KV 45, 64, 90, 100 and 130 at 100 L |
| KV Data E22:E25 / FQ22:FQ25 | KV 150, 180, 230 and 280 at 200 L |
| KV Data E26:E30 / FQ26:FQ30 | KV 300, 350, 400, 450 and 600 at 300 L |
| KV Data row 20 | Only E20 (`KV 100`) and FQ20 (100 L) contain values. Flow, head, efficiency, NPSHr, impeller power and speed remain blank. |
| KV rows 282 and 284 | `KV 20-30-1` and `KV 20-40-1` have three and four stages. Both reference an unsuffixed Model2. Neither row states the full/medium/small stage mix. The KV 20 family curves do not resolve the individual mixes. |

The 17 individually checked catalogue entries are `KV 100-10-1`, `KV 100-10`, `KV 100-20-2`, `KV 100-20-1`, `KV 100-20`, `KV 100-30-1`, `KV 100-30`, `KV 100-40-1`, `KV 100-40`, `KV 100-50-1`, `KV 100-50`, `KV 100-60-1`, `KV 100-60`, `KV 100-70`, `KV 100-80`, `KV 100-90` and `KV 100-100-1`. All retain the V5.01.12 ID. These 17 and the two suffix models above remain unavailable for hydraulic selection and performance PDF generation.

To complete hydraulic integration, the manufacturer needs to supply the KV 100 performance tables, validated model-to-impeller mix and speed information, plus the two KV 20 mixes. Confirmed motor electrical and tank approval records can be included when provided by their data owners.
