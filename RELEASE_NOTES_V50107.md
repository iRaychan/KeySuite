# KeySuite V5.01.07 local review build

Baseline is the supplied KeySuite V5.01.06 FULL archive, SHA-256 `bc17d7a110bfae604921b9cbaa1ff5ccb0d450196faf9bcc4427415a68bcf573`. The UPGRADE overlays that baseline.

| Request | Change and root cause |
| --- | --- |
| 001 | Manual Baseplate, standalone Engine and Pumpset controls use Type → RPM → HP → Model. The old Baseplate code constructed RPM options after filtering by HP, allowing speed changes to be constrained by the downstream rating. |
| 002 | All five costing panels use a shared countdown and independent edit states. The old Engine and Tank controls had a timeout but no countdown tick. Baseplate Save read all unlocked panels, called a full pricing and quotation refresh, and rebuilt the form after the RPC. The updated handler displays Saving immediately, suppresses duplicate writes, preserves the active edit on errors and locks the saved panel on success. Local timing is reported separately from hosted latency. |
| 003 | The operating field previously read the selected Engine's catalogue rating. It now reads hydraulic `performance.rpm`. The Engine rating remains part of commercial data and the existing recommendation formula remains in use. |
| 004 | Optional Battery & Cable is stored in Engine configuration and priced once through the Engine BOM component. The two prices are independent and blank is distinct from zero. Voltage choices require verified starting-system compatibility. |
| 005 | Added HSC catalogue, selector, Product and price routes, independent Baseplate book, stock variant integration and the ES-template performance PDFs. See the import and regression reports for source coverage, formulas and limitations. |
| 006 | Tank Size Costing now lives under Engine Price List and reads/writes the existing central tank table. Fabrication and tank costs remain in the Baseplate component. |

## Database migration

`supabase/migrations/20261205152712_v50107_hsc_and_battery_costing.sql` depends on the V5.01.04 Engine and existing commercial pricing/Stock migrations. It adds Engine starting-voltage metadata, two nullable Battery prices, HSC catalogue identifiers, per-currency price overrides, independent HSC fabrication costing, and integration with existing pricing scope and exact Stock variants. The active Tank table needs no move or reseed.

The build and migration were tested with local fixtures. There was no GitHub deployment, hosted migration or production data write for this release.
