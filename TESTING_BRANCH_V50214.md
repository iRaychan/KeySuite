# V5.02.14 Phase 02 testing branch

1. Start from the approved V5.02.13 merge `20f00964ef58c5dc5567ae5244f1bb0353120ec4`, or verify that the chosen local branch has the same application baseline. Preserve existing repository workflows.
2. Overlay the Phase 02 UPGRADE and compare the working-tree diff with `MODIFIED_FILES_V50214.txt`. If Phase 01 was previously overlaid locally, remove its superseded migration file. A database that ran Phase 01 needs a separate corrective upgrade.
3. Keep the branch local until authorized. After explicit staging approval, follow the separate migration and rollback instructions and run the open checks in the acceptance report.
4. Exercise the authority matrix with named staging accounts, including BSI-only, All Series, explicit partial-series, Quotation-only, Price List, Stock-only, History-only and denied roles. Include authenticated REST calls, mixed quotation lifecycle and final commercial PDF output.
5. Recheck existing V5.02.13 Assembly, BFI pricing and Stock Codes using the approved fixtures. Record native Safari separately from Playwright WebKit.
