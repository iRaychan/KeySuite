# KeySuite V5.02.15 Phase 02

- **Bug 001** An authorized operator can void a standalone Stock Out after a later independent Stock Out from the same position. The existing reversal restores the original quantity and serial availability and links the reversal to the retained voided record. Linked movements, overlapping serials, reservation conflicts and other ambiguous dependencies still block the action. Other movement types retain their previous dependency checks.
- **Bug 002** BSI and BHI series selectors use the same series-button class as BFI. Existing groups, counts, filters and model panels are preserved.
- **Bug 003** Motor and Engine use the BGJ action grid with Stock, Cost, an empty Curve slot, Assembly and Quote. The selected model, description and engine dimensions and weight stay visible.

The application remains V5.02.15. The service worker uses a new asset revision for the updated client files.
