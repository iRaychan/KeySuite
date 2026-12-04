# Engine V1.1 workbook validation

The supplied Engine workbook SHA-256 is `07aea6883dbc523dcf240bb7e151ee94ff578c827a866eab90af7ae63dbb4119`. The supplied V5.01.04 FULL ZIP SHA-256 is `ffe341c392c874737b6a74e5b01d8c023677331934bc32ecd62b45916f8dc7cc`.

| Source range | Cooling and RPM | Models | Shaft diameters |
|---|---|---:|---|
| HP rows 4–9 | Air Cooled, 2900 | 6 | 6 × 24 mm |
| HP rows 14–30 | Water Cooled, 3000 | 17 | 10 × 55 mm, 5 × 65 mm, 2 × 75 mm |
| HP rows 36–49 | Water Cooled, 1500 | 14 | 2 × 55 mm, 7 × 65 mm, 5 × 75 mm |

All model IDs are unique and match V5.01.04. A typed workbook read and an independent row comparison verified model name, HP, speed group, cooling group, shaft diameter, L, W, and tank mapping against the app catalogue. The `Price` sheet contains 31 USD values totaling USD 144,971 and six blank Air Cooled prices. Price and rarity match the original import row for row. All water models have a mapped S, M, L, or XL tank. XXL remains available as an override. Air Cooled models have the built-in tank and no external tank mapping.

BWC 4N60E comes from HP row 19 and Price row 19. It is rated 60 HP at 3000 rpm, with a 55 mm shaft, 1150 × 600 mm dimensions, default M tank and USD 1494 source price.

The Engine sheet has standalone voltage, speed, and type lists without model assignments. The import uses the explicit groups in the HP sheet, including 2900 rpm. Two example descriptions in water groups say Air Cooled. The group headings govern the descriptions. The workbook contains no weights, model-specific wiring, shaft centre heights, external tank prices, or Air Cooled prices. The Baseplate workbook named in the brief was unavailable. The approved V5.01.04 estimating formula remains in use, including the 0 mm estimated shaft-height difference. Weight-dependent estimates remain unavailable.

The V1.1 migration fills shaft values on the 37 existing IDs. It aborts on a missing catalogue ID or a differing configured diameter. It reports existing USD or rarity differences without updating price rows. Existing RMB and MYR, tank prices, inventory, assembly, Staff and quote-history records are outside the migration. Live conflicts remain unobserved because the build and tests used local fixtures.
