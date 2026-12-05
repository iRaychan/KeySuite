# Phase 003 regression report

**Environment:** local headless Chrome, fixture REST/RPC data, and local PGlite. Quotation checks used the application's shared authorization function with a fixture implementing explicit allow/deny results for each key. Financial figures below are fixture values.

| Group | Result | Evidence |
| --- | --- | --- |
| A · Engine quotation permission | PASS | Direct selector Quote and Product/Assembly handoff checked identical ES, Engine, Baseplate and Coupling permission keys and carried RM21,960 per set. Removing the Engine key blocked both. The grouped System route retained the permitted Engine leaf and quoted RM43,920 for two sets. The existing Motor pricing suite matched both handoffs. |
| B · Driver sizing | PASS | ES and ISO produced solved hydraulic results. The ES 65-26 case retained a 50 HP Motor recommendation. The Engine requirement was 52.2907 HP before catalogue selection, giving 55 HP. A manually selected undersized Engine displayed the same red treatment as an undersized Motor. |
| C · Hydraulic continuity | PASS | ES 65-26 at requested 80 m³/hr and 80 Mtr, Ø245 mm, 2900 RPM and 50 Hz. At the duty flow the pump curve had 83.5401 m head, 66.7384% efficiency, 36.5816 HP shaft power, and 2.8292 m NPSHr. The entire four-chart HTML matched across the switch and the repeat switch. A 3000 RPM Engine rating stayed separate. The low-speed test retained a 1450 RPM pump with a 1500 RPM Engine rated speed. The saved selection payload retained independent pump and Engine speeds. |
| D · Safety factor | PASS | Verified a negative Motor option, full-precision calculation, one decimal place, highest valid duty BHP in a multi-duty sample with parallel-pump counts, and omission at zero shaft power. Existing red warning stayed independent. |
| E · Standalone Baseplate | PASS | ES default Motor mode, Water and Air choices, catalogue model and geometry, editable Engine member quantity, zero-priced XL override, Motor readonly fields, and reopen of the individual configuration. ISO Engine geometry and independently configured fabrication/rate fixture were exercised through the Product page. |
| F · Fabrication settings | PASS | Held the Engine panel for three seconds, saved the Engine paint price and reinitialized from the fixture RPC return. Engine fabrication changed RM5 while the Motor total was unchanged. ES and ISO Engine rates remained distinct. Shared tank price updates reloaded, including an explicit zero. Existing database fixture passed Engine price and tank role restrictions. |
| G · Costing consistency | PASS | ES 65-26 and ES 80-26 integrated fixtures resolved the 55 mm Engine shaft with a compatible coupling, shared Frame 125, 1706 × 730 mm and RM1,260 fabrication. Tank M priced once at RM400. Unpriced tank retained fabrication and blocked System transfer. Air Cooled and explicit-zero tank cases passed. The standalone length-member override and zero-priced XL tank transferred into one Engine Baseplate BOM row with identical fabrication cost. Passed Cost, direct Quote, Pumpset and System price reconciliation and no customer-facing Tank Size text. |
| H · Existing functionality | PASS | Browser fixture passed mutual exclusion, Engine/Motor replacement, Flexible Coupling, draft persistence, and quotation layout. Printed one page for each Engine speed sample, three pages for the existing Motor and Bare Shaft samples, and two pages for Keylargo and TESK quotations with a cover page followed by items. Pricing and Staff/Customer PGlite suites passed. |

## Remaining coverage

| Check | Result |
| --- | --- |
| Hosted customer, role and pricing data. Full authenticated Dashboard and Product navigation through every live entry path. Hosted confirmation of the ES and ISO JSON save routines. | NOT TESTED |
| Full ISO Engine pricing in every integrated path. ISO needs its own configured family price book. BGJ Engine Baseplate sizing still needs verified pump dimensions and a supported mapping. | NOT TESTED |
| Manual standalone ISO Assembly and Quote through a hosted saved draft. Full end-to-end restore of an archived technical PDF selection. | NOT TESTED |
| Live form interaction for every multi-duty, parallel and frequency input combination, responsive width on physical devices, and CR/CHC SF in each supported view. | NOT TESTED |

The production case in the screenshots has a different customer and commercial configuration. Fixture prices establish route parity for a known configuration. The Bare Shaft report retained its baseline three-page output, including its existing Motor technical content.
