# KeySuite V5.01.19 — KeyStock corrective candidate

11 December 2026. KeyStock V1.05 remains unchanged in version. Exact V5.01.18 FULL archive is the baseline.

- 001: single-line configuration summaries and fixed aligned batch metrics, horizontally scrollable.
- 002: selected component inheritance and removal of the redundant critical group control when its identity is already established; retain its original specification key for the database contract. Remove the confirmation checkbox. Green compulsory manually entered cost for users with stock costing permission; existing restricted-cost access is preserved, not bypassed.
- 003: search customer rows by name, deduplicate exact account IDs, group the actual customer entity key, and distinguish genuinely different same-name entities. Multiple accounts within the same company are explicitly chosen, showing account owner/ID, not automatically merged. No database rows changed.
- 004: remove duplicate Label display; FIFO defaults on eligible Stock Out/Transfer, Selected Batch remains available, including the originating batch when selected. Stock In remains reference-only. Existing ledger allocation remains authoritative.
- 005–007: session-memory customer/invoice defaults survive KeyStock navigation and successful actions. One shared customer picker with editable manual text or existing account selection; independent clear buttons. Reservation inherits customer only, not invoice as PO. Transaction edits do not overwrite shared defaults. Clear on authentication change, exiting KeyStock or explicit Refresh.
- 008: shared searchable model picker for Reservations, Stock Movement and Add Stock. Available model IDs remain eligible according to each existing workflow. No-stock eligible catalogue models remain available to Add Stock. Series/configuration dropdowns remain.

No V5.01.19 migration required for the above client corrections. The already applied V5.01.18 schema is required. No production deployment or production data changes were performed. See the test report for scope and limitations.
