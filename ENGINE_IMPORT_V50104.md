# Engine source import and validation

The Engine workbook `004 - Engine - 261203 - V1.0.xlsx` has three sheets: Engine, HP, and Price. The Baseplate workbook `004 - Baseplate Engine 261203 - V1.0.xlsx` has Baseplate and Formula sheets. Both were read as typed cells, including blanks.

| Configuration | HP / Price rows | Models | Positive USD prices |
| --- | --- | ---: | ---: |
| 2900 rpm Air Cooled | 4–9 | 6 | 0 |
| 3000 rpm Water Cooled | 14–30 | 17 | 17 |
| 1500 rpm Water Cooled | 36–49 | 14 | 14 |
| Total | | 37 | 31 |

An independent typed-cell comparison matched every seeded model, HP, speed, length, width, tank mapping, rarity and USD value to HP/Price source rows. The 31 USD values sum to USD 144,971. A PGlite check matched the complete stored technical catalogue to the selector catalogue. Air Cooled contributes six null USD rows with original Many rarity. Blank RMB and MYR prices are available to maintain after migration.

## Source interpretation and limitations

- The generic Engine sheet lists voltage options without assigning them to models. The application does not present them as model specifications. The approved cooling and RPM categories come from the HP sheet groupings. The 1500 rpm table labels column D “USD,” but its cells contain L/XL tank codes and its numeric USD prices are on the separate Price sheet. Water Cooled descriptions follow the approved format. Heat Exchanged is excluded.
- Both water groups have tank mappings. No Air Cooled mapping or initial tank price is supplied. XXL is editable but has no mapped model. An explicitly entered tank price of zero is distinguishable from an unavailable blank.
- Weight and Engine shaft diameter are absent for all models. No physical shaft height is recorded as verified. In estimating a compatible ES or ISO set the selected pump shaft height supplies the 0 mm difference. A missing weight leaves the estimate unavailable; missing fit data blocks the priced coupling.
- Baseplate!B4:J9 supplies frame group, gap, channel and hole diameter. Formula!C4:C7 and C16:C32 contain written expressions rather than a recalculable Excel model. The implementation keeps both overall length and the fabrication L3, uses the detailed W1 rule with two frame gaps and a 326 mm minimum, interprets L4 as the stated threshold lookup over F + half M1 + 6 + 15% of Engine length, and uses continuous upper HP bounds between the listed frame bands. The malformed C31 expression is interpreted as 4/6 mounting holes from the L5 span. Series-specific fabrication quantity and material costing remain in the Baseplate price book. Confirm these interpretations with engineering before using estimates as fabrication inputs.
- BGJ supplies some model sizes in the existing catalogue but lacks the required End Suction-style geometry and verified Engine Baseplate rules. That path allows design review with a draft and blocks complete automated quote.

Workbook SHA-256 values

- Engine `2c6fb7ae450e9af50d8876646be8cdbec615745b1f3ff617a18dbf5718ab41f8`
- Baseplate `7e7ca7e2c0d94e92dac7215ff7f65ce86aeaff8d789da944aa69066a40c30f3f`
