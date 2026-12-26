# BDX workbook reconciliation

Source: `004 - BDX -  261227 - V1.0.xlsx` (SHA-256 `627ef881c9d78de8179ca02c6737eb16f9156e4e1f78d30319d2eb38b82784e8`). Compared BDX!B4:G23 to every SQL catalogue row. Phase support was verified against Pricelist!C4:G23 using the phase-specific Many entries. Fractional Excel artifacts such as 0.55000000000000004 were represented as their displayed decimal values.

| Workbook row | Model | kW | HP | Suction × discharge | Supply suffixes |
|---:|---|---:|---:|---|---|
| 4 | BDX 70-05 | 0.37 | 0.5 | G1¼ × G1 | M, T |
| 5 | BDX 70-07 | 0.55 | 0.75 | G1¼ × G1 | M, T |
| 6 | BDX 90-10 | 0.75 | 1 | G1¼ × G1 | M, T |
| 7 | BDX 120-07 | 0.55 | 0.75 | G1¼ × G1 | M, T |
| 8 | BDX 120-12 | 0.9 | 1.25 | G1¼ × G1 | M, T |
| 9 | BDX 120-20 | 1.5 | 2 | G1¼ × G1 | M, T |
| 10 | BDX 200-12 | 0.9 | 1.25 | G1½ × G1 | M, T |
| 11 | BDX 200-20 | 1.5 | 2 | G1½ × G1 | M, T |
| 12 | BDX 200-25 | 1.85 | 2.5 | G1½ × G1 | M, T |
| 13 | 2BDX 70-10 | 0.75 | 1 | G1¼ × G1 | M, T |
| 14 | 2BDX 70-12 | 0.9 | 1.25 | G1¼ × G1 | M, T |
| 15 | 2BDX 70-15 | 1.1 | 1.5 | G1¼ × G1 | M, T |
| 16 | 2BDX 70-20 | 1.5 | 2 | G1¼ × G1 | M, T |
| 17 | 2BDX 120-15 | 1.1 | 1.5 | G1¼ × G1 | M, T |
| 18 | 2BDX 120-20 | 1.5 | 2 | G1¼ × G1 | M, T |
| 19 | 2BDX 120-30 | 2.2 | 3 | G1¼ × G1 | M, T |
| 20 | 2BDX 120-40 | 3 | 4 | G1¼ × G1 | T |
| 21 | 2BDX 200-30 | 2.2 | 3 | G1½ × G1 | M, T |
| 22 | 2BDX 200-40 | 3 | 4 | G1½ × G1 | T |
| 23 | 2BDX 200-50 | 3.7 | 5 | G1½ × G1 | T |

All rows list 10 Bar. SS304, mechanical seal, two-pole motor, 50 Hz, and 240 V / 415 V are represented from the brief and Description examples. Pricelist source cells are empty. The workbook contains no currency multipliers and the dimension columns are blank. No engineering assets were added.

The 2BDX headings on Description rows 17 and 24 identify the product; sample lines B18 and B25 omit the leading 2. BDX row 18 supplies the authoritative designation, 2BDX 120-20, so the generated names are 2BDX 120-20M and 2BDX 120-20T.
