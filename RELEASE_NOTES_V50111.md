# KeySuite V5.01.11 release notes

Local corrective build based on the supplied V5.01.10 FULL archive. Its SHA-256 is `7309f6513066dc747f692c8b6fe92f0fea70d5a79908fc2245304ddfaf7147fe`.

- Bug 001. The main selector message handler routes HSC to its own pricing and quotation flow once. It keeps the selected HSC description, required duty, actual operating point, material, driver and mounting details. A missing source can open manual pricing after the commercial access check.
- Bug 002. ES and ISO standalone Baseplate pages use one horizontally aligned Engine checkbox and label. Both use the existing shared form and calculator.
- Bug 003. HSC uses the shared Role Brand / Series and Customer Price Preference checks. Existing selections are stored by series. All Series selects the rows listed for that brand when saved. HSC access is also checked on assembly transfer, BOM cost review and quotation save. Automatic customer permission initialization for newly introduced series awaits a policy decision.
- Bug 004. A new Manifold Only quote keeps the model in Model / Item, formats the header size with fractions and includes the accessory lot suffixes. The optional pressure tank and quantity fields supply description text from the selected catalog record. Tank Fitting remains the existing pricing input. The pressure tank description field does not add a price or BOM component.

The release is for local review. See the regression report for tested scope and remaining sign-off items.
