# KeySuite V5.00.98 staging release

This build overlays the supplied KeySuite V5.00.97 FULL package. Use the full ZIP for a clean staging copy or apply the upgrade ZIP to that exact baseline. The upgrade manifest records the baseline and file SHA-256 hashes. KeyStock remains V1.05.

## Release changes

- CHC C4, CHC C6 and CR motor substitutions now deduct the included motor's converted source cost and add the selected motor's converted source cost. The existing pump pricing rule runs on the adjusted package, including eligible customer factors and fuel. The CHC quotation receives the calculated price and source snapshot directly.
- CHC C6 Product Curve uses the V1.3 workbook for compatible motor ratings, stool lengths and the dimensional baseline. The report retains the original drawings and table layout.
- B and BCP are independent B.G.Reich product and price-list series. BCP4 remains under BCP. Single- and three-phase SKUs are distinct complete pumps in both costing and stock.
- The quotation editor measures its five visual guides from the print layout. The guides appear only in the editor.

## Database prerequisite

Apply only the new `supabase/migrations/20261130132125_v50098_b_bcp_catalogue.sql` migration to a staging database that already has the V5.00.97 prerequisites. It adds the B/BCP price table and seed, enables their pricing rules and multipliers, and links the phase-specific SKUs to KeyStock. Reapplication preserves saved prices. Existing customer and quotation records and existing stock transactions are outside this migration.

Set the B/BCP category rules and source prices in staging before automatic quoting. The source workbooks supply zero for all 190 available variants. Blank phase cells represent unavailable variants.

## Known limits

- Staff pricing inheritance remains pending in this baseline. The new series use the current shared customer pricing and permission paths.
- Eight CHC C6 models retain their original equipment because the workbook marks the original motor size unavailable in the stool table. The V5.00.97 CR catalogue compatibility limitations also apply.
- The BCP workbook includes 4-pole BCP 150 family entries. These are included under BCP with their BCP4 commercial names.
- For an amount-only template, the Unit Price guide shows the corresponding position from the full-column layout. The other guides follow the selected template's visible geometry.
