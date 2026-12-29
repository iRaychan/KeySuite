# SLJ workbook reconciliation

Source: `004 - SLJ -  261229 - V1.0.xlsx`  
SHA-256: `70aefc91f85f798102dbfbb87d1dd09fc8d75637911071c433dedc19f1906f01`

Reviewed the SLJ Master rows 4–5, matching Pricelist rows, the Description worksheet. The 2 Master models reconcile to 2 exact commercial configurations.

SLJ!F4:F5 records G1½ for both inlet ports. The raw master value is preserved. Description!B6 specifies discharge only for SLJ 400. The display and commercial description use G2 for SLJ 400 and G1½ × G2 with the vertical stand note for SLJ 400V.

| Master row | Base model | kW | HP | Max bar | Master inlet | Discharge | Exact model designations |
|---:|---|---:|---:|---:|---|---|---|
| 4 | SLJ 400 | 0.4 | 0.55 | 2 | G1½ | G2 | SLJ 400 |
| 5 | SLJ 400V | 0.4 | 0.55 | 2 | G1½ | G2 | SLJ 400V |

Pricelist rarity defaults to Many for supported configurations. Source price cells are blank, and the workbook supplies no exchange multipliers, verified curves, or dimensions. The catalogue leaves those values unset.
