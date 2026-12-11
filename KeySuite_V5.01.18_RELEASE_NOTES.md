# KeySuite V5.01.18 — Phase 004 release notes

**11 December 2026 · Local corrective release candidate · Baseline V5.01.17 FULL**

This is the continuation of the original Phase 004 working directory, not a fresh rebuild or a V5.01.19 release. KeySuite application version is **5.01.18**; KeyStock remains **V1.05**. Quotation PDF version remains 1.09. App release metadata and cache revision are 50118. The existing Selection first-open component retains its own V5.01.17 implementation label.

## Original approved corrections

| Item | Change |
|---|---|
| 001a | Add Spare Stock inherits the actual model, component, specification and unambiguous active supplier/location. Supplier/location remain editable; manual quantity and component cost, Malaysia local date, default Spare Stock Purchase reason and optional remark. No pump quantity is increased. |
| 002a | Stock In offers Selected Batch only as a reference; receiving creates a separate uniquely numbered lot. FIFO and Selected Batch remain for Stock Out and Transfer. |
| 003a | Movement Type dropdown light blue (#D5E8FC), dark text. |
| 004a–b | Compact configuration including the actual Normal Group prefix; readable batch number/SN where relevant, not truncated internal pump UUIDs. |
| 004c | Resolve historical component requirements only from recorded values or a reliable original configuration; authorized append-only specification linking when history exists. Existing links, original snapshots and identities preserved. |
| 004d–e | Compact outstanding grouped rows by exact configuration, part and specification, with separate expandable per-record details and restored history. No grouping of incompatible configurations. |
| 004f | Grouped full/partial restoration including partial quantity within one component record. Verified compatible purchased or retained stock, or referenced external replacement. Audit allocation per original removal; final pump availability only when every missing component has been restored. |
| 005a–b | Separate series/model/configuration/available selections; date first, customer mode and mandatory customer, optional red PO No. instead of reservation invoice. Reservations do not deduct physical stock; historical invoices remain. |
| 006a–c | Critical Group hidden on Add Stock only; series-level Pricelist Link and Normal Group options load immediately. Compact labels; canonical ES ten-code order, applied to KeyStock, Selection and Product. |
| 006d | Independently editable receiving rows, inherited defaults snapshotted per row, exact model/configuration/label validation, red X, precise raw nullable landed cost, two-decimal display, horizontal scroll. Whole receipt saves atomically. |
| 007a–b | Canonical ES Configuration finder order. Saved mapping display follows actual configured arrangement order for any series. No mapping ID or configuration identity rewritten. |
| 008 | Same-sized Supplier/Location tabs with 12px gap and visible active colour; horizontal Filter/Clear; existing supplier/location management and relationships preserved. |

## Approved continuation add-ons

- **001a** — Stock Check shared Customer (80%) and Invoice No. (20%) above Search Model. Equal-height cyan fields (#CFFAFE), individual red X clear buttons, existing customer record selection or manual name, invoice string preserved including leading zeros.
- **001b** — Within Stock Check actions, customer and invoice are editable transaction-specific inherited defaults; completing or returning from an action and selecting another model preserves shared inputs. Unrelated navigation, authentication change and refresh clear temporary memory values. Existing reservation customer only (never convert invoice into PO). Customer/Invoice fields are not added to internal movements.
- **002a/002b** — Date and Model remain left aligned, no-wrap, with minimum widths to accommodate 30 Nov 2026 and ISO 350-300-500; transaction logs retain all columns, expansion, filtering, horizontal scrolling.
- **003a** — A KeyStock-scoped validated text/calendar date editor reliably displays DD MMM YYYY across browsers. ISO values for requests, date-only records, comparison, sorting, stored audit and batch numbering remain unchanged. Timestamp display retains time in MYT. Other modules and quotation PDF dates are untouched.

## Data and compatibility

A narrow additive database migration is required for grouped restoration allocations, safe historical specification-link enrichment, row-specific receiving validation and reservation PO. The add-ons require no further database migration. No seed, reset, destructive update, deployment or production migration was performed. Existing identifiers, historical records, pricing engine, catalogue, hydraulic data and PDF template files are protected.

See the root-cause report, detailed test report, complete changed-file manifest and upgrade/migration/rollback instructions. The exact baseline overlay and FULL archive are verified by SHA-256 and ZIP CRC. Actual native Safari and installed macOS Chrome were tested. Windows Chrome and Edge and authenticated production/staging operations are NOT TESTED. The local review candidate awaits owner approval.
