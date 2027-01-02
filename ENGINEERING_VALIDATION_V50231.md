# CHCA and Movitek engineering validation

**PASS** for catalogue-wide calculation checks. **BLOCKED** for dimensions the supplied sources cannot establish. Native Safari and authenticated end-to-end testing are **NOT TESTED**.

CHCA has 18 hydraulic groups and Movitek has two. Each supplies 20 flow, efficiency, NPSHr and per-stage head coordinates per group. Every populated hydraulic array matches the corresponding CR array point for point. The user confirmed that these products intentionally share performance data. Each series uses its own workbook geometry.

The importer checks each model’s stages, impeller mix, applicable reduced-impeller arrays and motor rating. The runtime combines full/reduced stage head, uses CR stage-weighted efficiency and applies speed scaling once. NPSHr has its own interpolation. Selection uses coordinates 8–20, the existing 5% head shortfall threshold and the CR ranking criteria. Plotted shaft power uses the same interpolated head and efficiency as the duty calculation.

The numerical tests cover low, intermediate and high points on all 436 accepted models, with 1,308 independent comparisons of head, efficiency, NPSHr and shaft power. Coverage includes 347 full-stage and 89 reduced-stage models, repeated flow coordinates, both boundaries and rejection of invalid data and extrapolation. At 27 sampled points the requested shaft power exceeded the catalogue motor kW. Flow & Head selection excludes those combinations. A manual Product Curve displays the motor warning when applicable.

Automated WebKit opened both Product Curves and both Selection Curves. It captured the generated PDF reports, verified the material-specific headings and NBR seal selection, and checked that they did not contain CR dimension drawings.

## Dimensions

- Numeric model-level dimensions come from each master. Where B1, B2 and H are present, H must independently match the sum before display.
- Exact model-group/material names link to numeric footprint values. The 16 CHCA and two Movitek row-2 Excel VALUE errors have no usable values or formulas in the supplied files. Conflicting footprint attributes for the same exact key remain unavailable.
- The Movitek 10 standard footprint uses 245 mm L and W. The CHCA 1 standard footprint uses its own 250 mm L and 235 mm W.
- Manufacturer drawings and dimensions for unverified alternate fittings remain unavailable.
