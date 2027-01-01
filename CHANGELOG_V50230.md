# KeySuite and KeyStock V5.02.30

- **Bug 001** adds BPT as a B.G.Reich pressure tank family. It has five models and five standalone SKU configurations. Product, Pricelist, Brand Mapping and KeyStock use the shared catalogue and authorization paths. The Assembly action routes to the System tank section.
- **Bug 002** adds BMB as a B.G.Reich complete pump family. The fourteen models have 27 M/T configurations, including thirteen M and fourteen T. Product uses the existing shared action slots and a supply selector. BMB assemblies retain the included motor description.
- **Bug 003** adds HSC 150-38, HSC 200-30, HSC 200-38 and HSC 250-30 to the existing HSC commercial catalogue. The six installed HSC material and seal combinations apply to each model. Commercial descriptions use the supplied suction and discharge sizes. Engineering selection continues to read the existing curve data.
- **Bug 004** sorts KeyStock series controls by their displayed names after availability filtering. Shared configuration ordering still applies within a series. The KeyStock configuration management panel remains available.
- Version displays and the asset cache identify V5.02.30. KeyStock remains V1.05.

This release adds one guarded database migration. The V5.02.29 Brand Mapping helper, simplified Stock Valuation label logic, export workbook writer, stock search matcher and receipt recovery RPC retain their existing definitions.
