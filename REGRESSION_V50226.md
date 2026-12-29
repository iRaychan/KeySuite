# Targeted regression verification

- Automated WebKit passed the existing Quick Stock fixture on Dashboard, Product, Selection and Quotation. It covered BFI/BFIN, BHI, BSI/BSIN, BRH and ES, including exact phase searches, duplicate aggregation, permission state, and retained inputs.
- The new automated WebKit fixture covered the BGH panel along with BGCH and the five new families, CHC sorting, and Stock Check search projections in the shared Quick Stock dialog.
- The isolated PostgreSQL run verified BGH still has 75 distinct configurations and the BGCH and five-family migration does not seed prices. The receipt harness verified duplicate-click suppression and request replay.
- ISO, KV, CR, BFI-A, BDX/2BDX, BSW/BSV and DP were reviewed for directly affected boundaries or left on their existing independent controllers. Signed-in end-to-end regression for these series remains untested, including their pricing, stock actions and quotations.
- The local Pages build reported V5.02.26 and staged 483 files. It checked 757 existing reference edges, with 72 inherited unresolved literals. No Pages publication was triggered.
- Engineering ranking and chronological History paths keep existing code. Safari 27.0.1 was installed, but its native automation session timed out. Browser acceptance relied on automated WebKit.
