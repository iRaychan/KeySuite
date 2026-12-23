# DP workbook and catalogue reconciliation

Source workbook `004 - DP - 261223 - V1.0(1).xlsx` · SHA-256 `d64a8efef4ac58e19f70d8e8fb97e2d377a6eb30c5c7cd4f99e9250bd91597de`.

| Worksheet | Reconciliation |
| --- | --- |
| DP | Master ratings, connection sizes, phase and configuration in B4:J48. Material key in L4:M7. |
| Product Panel | All 45 commercial model labels reconciled. Series labels are DPV A, DPV B, DPHM and DRV. |
| Pricelist | C4:F48 matches all 45 commercial model labels. All Rarity cells say Fixed. All Price cells are blank. No source prices or multipliers were seeded. |
| Description | B4:C36 gives the descriptions and electrical supply for the five series/configuration combinations. All supplied motors are 2-pole and 50 Hz. Voltage follows the stated configuration, with 415 V for 3Ph and 240 V for 1Ph. |

The master model prefixes DPV and DPHM were reconciled with the Product Panel and Pricelist names without creating additional SKUs. The DPHM name follows Product Panel. Its inlet uses master cell DP!H47 (G1¼), in place of Description!B28 (G¼). “Stainless Stel” is corrected to “Stainless Steel.” Both vertical series use “Vertical Multistage Pump.” DRV has no inlet field in the model panel or quotation description. No further technical conflicts were identified in the supplied cells. No performance curves or engineering duty values were supplied.

DPVF maps to Stainless Steel 304 / Mechanical Seal. DPVCF and DPHMC map to SS304 (Cast Iron Connection) / Mechanical Seal. DRV maps to CI / CI / SS / Mechanical Seal. The exact Pricelist Link is the stable family-qualified key plus the configuration code below.

| DP row | KeyStock / Pricelist key | Commercial model | kW | HP | Connection | Electrical | Configuration |
| ---: | --- | --- | ---: | ---: | --- | --- | --- |
| 4 | `DPV_A:dpvf-4-30` | DPVF 4-30 | 0.55 | 0.75 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 5 | `DPV_A:dpvf-4-110` | DPVF 4-110 | 2.2 | 3 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 6 | `DPV_A:dpvf-4-250` | DPVF 4-250 | 4 | 5.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 7 | `DPV_A:dpvf-10-40` | DPVF 10-40 | 1.5 | 2 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 8 | `DPV_A:dpvf-10-160` | DPVF 10-160 | 7.5 | 10 | DN40 × DN40 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 9 | `DPV_A:dpvf-18-140` | DPVF 18-140 | 15 | 20 | DN50 × DN50 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 10 | `DPV_A:dpvf-32-10` | DPVF 32-10 | 2.2 | 3 | DN65 × DN65 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 11 | `DPV_A:dpvf-32-40` | DPVF 32-40 | 7.5 | 10 | DN65 × DN65 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 12 | `DPV_A:dpvf-45-10` | DPVF 45-10 | 4 | 5.5 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 13 | `DPV_A:dpvf-45-20` | DPVF 45-20 | 7.5 | 10 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 14 | `DPV_A:dpvf-45-30-1` | DPVF 45-30-1 | 11 | 15 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 15 | `DPV_A:dpvf-45-40-1` | DPVF 45-40-1 | 11 | 15 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 16 | `DPV_A:dpvf-45-50` | DPVF 45-50 | 18.5 | 25 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 17 | `DPV_A:dpvf-45-60-1` | DPVF 45-60-1 | 18.5 | 25 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 18 | `DPV_B:dpvf-2-5b` | DPVF 2/5B | 0.37 | 0.5 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 19 | `DPV_B:dpvf-2-7b` | DPVF 2/7B | 0.55 | 0.75 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 20 | `DPV_B:dpvf-2-16b` | DPVF 2/16B | 1.5 | 2 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 21 | `DPV_B:dpvf-2-30b` | DPVF 2/30B | 2.2 | 3 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 22 | `DPV_B:dpvf-4-4b` | DPVF 4/4B | 0.55 | 0.75 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 23 | `DPV_B:dpvf-4-6b` | DPVF 4/6B | 1.1 | 1.5 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 24 | `DPV_B:dpvf-4-7b` | DPVF 4/7B | 1.1 | 1.5 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 25 | `DPV_B:dpvf-4-8b` | DPVF 4/8B | 1.5 | 2 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 26 | `DPV_B:dpvf-4-9b` | DPVF 4/9B | 1.5 | 2 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 27 | `DPV_B:dpvf-4-11b` | DPVF 4/11B | 2.2 | 3 | DN25 × DN25 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 28 | `DPV_B:dpvf-6-2b` | DPVF 6/2B | 0.37 | 0.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 29 | `DPV_B:dpvf-6-3b` | DPVF 6/3B | 0.75 | 1 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 30 | `DPV_B:dpvf-6-4b` | DPVF 6/4B | 1.1 | 1.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 31 | `DPV_B:dpvf-6-5b` | DPVF 6/5B | 1.1 | 1.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 32 | `DPV_B:dpvf-6-6b` | DPVF 6/6B | 1.5 | 2 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 33 | `DPV_B:dpvf-6-7b` | DPVF 6/7B | 1.5 | 2 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 34 | `DPV_B:dpvf-6-9b` | DPVF 6/9B | 2.2 | 3 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 35 | `DPV_B:dpvf-6-10b` | DPVF 6/10B | 2.2 | 3 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 36 | `DPV_B:dpvf-6-12b` | DPVF 6/12B | 3 | 4 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 37 | `DPV_B:dpvf-6-14b` | DPVF 6/14B | 3 | 4 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 38 | `DPV_B:dpvf-6-18b` | DPVF 6/18B | 4 | 5.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 39 | `DPV_B:dpvf-6-22b` | DPVF 6/22B | 5.5 | 7.5 | DN32 × DN32 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 40 | `DPV_B:dpvf-10-3b` | DPVF 10/3B | 1.1 | 1.5 | DN40 × DN40 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 41 | `DPV_B:dpvf-10-4b` | DPVF 10/4B | 1.5 | 2 | DN40 × DN40 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 42 | `DPV_B:dpvf-10-6b` | DPVF 10/6B | 2.2 | 3 | DN40 × DN40 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 43 | `DPV_B:dpvf-10-13b` | DPVF 10/13B | 5.5 | 7.5 | DN40 × DN40 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 44 | `DPV_B:dpvf-15-9b` | DPVF 15/9B | 11 | 15 | DN50 × DN50 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 45 | `DPV_B:dpvf-15-10b` | DPVF 15/10B | 11 | 15 | DN50 × DN50 | 415 V / 3Ph / 50 Hz · 2P | `DPVF:3Ph` |
| 46 | `DPV_B:dpvcf-40-4b` | DPVCF 40/4B | 15 | 20 | DN80 × DN80 | 415 V / 3Ph / 50 Hz · 2P | `DPVCF:3Ph` |
| 47 | `DPHM:dphmc-2-6b` | DPHMC 2/6B | 0.55 | 0.75 | G1¼ × G1 | 240 V / 1Ph / 50 Hz · 2P | `DPHMC:1Ph` |
| 48 | `DRV:drv-20-3s` | DRV 20-3S | 1.5 | 2 | G3 | 415 V / 3Ph / 50 Hz · 2P | `DRV:3Ph` |

The 45 model names and keys are unique. Distribution is DPV A 14, DPV B 29, DPHM 1 and DRV 1. SQL catalogue counts and exact DP stock receipt and lookup were tested on an isolated fixture. Production account assignments require separate deployment approval.
