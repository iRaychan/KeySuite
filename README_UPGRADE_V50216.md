# KeySuite V5.02.16 package — V5.02.15 Phase 003

The package is labelled V5.02.16. The application continues to display V5.02.15.

1. Verify the GitHub Pages deployment source is Phase 002 commit `e96787cea1e0afc926c3bb9fc6a8aff756c42d6f`, or verify that later changes do not overlap the modified files.
2. After deployment approval, overlay the UPGRADE ZIP at the repository root and deploy through the existing Pages workflow. Use the FULL ZIP for a complete checkout.
3. This bug requires zero Supabase migrations. The FULL ZIP contains the baseline's historical SQL for reference. Keep the installed migration history as-is.
4. Reload the site and check KeyStock → Dropdown Management → Pricelist Link. Confirm BHI has two links, BSI has four, and BFI displays its existing mappings. In Add Stock, select an exact SKU and verify the Mechanical Seal and Elastomer controls before saving any real receipt.
5. To roll back the UI, redeploy the previous Pages commit through the normal release process. No database rollback is needed.

The separate, previously prepared non-serialised Stock Out void SQL remains in the Phase 002 development folder pending separate approval. This release uses the currently installed Stock Movement Void RPC.
