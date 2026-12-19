# Update the existing V5.02.13-testing branch

Open PR #3 was verified against head `808cd4efae122680160d65dc3d1f630c67acfe0d` on `V5.02.13-testing`, targeting `main`. Every replacement path matched the preceding final corrective package at that head. The production-numbered Stock Code migration and rollback are already present, and the obsolete filename is absent.

1. Open the existing testing branch in a local checkout. Confirm its head. If it has changed, review the difference before overlaying.
2. Extract the Assembly navigation UPGRADE at the repository root. It replaces eleven files from the list in `MODIFIED_FILES_V50213.txt`. The verified branch needs zero additions or deletions. Review the local diff and commit only these files to the existing testing branch when ready.
3. Check GitHub Actions on PR #3. Keep the PR open until native Safari acceptance, review of the outstanding items and explicit final approval.
4. After that approval, merge the existing PR into `main`. Verify the public GitHub Pages deployment serves V5.02.13 and loads the `50213-assembly-nav` assets. The Stock Code production migration is already complete.

## Native Safari targeted manual acceptance

Use native Safari and the accepted local HTTP setup or an authorized authenticated preview. Begin with the Assembly follow-up. Retain the prior Stock Code checks below for the outstanding native acceptance.

1. Repeat the reported VMS 32-5 flow with Bare Shaft Pump ticked and unticked. Verify that any successfully generated complete System opens with its correct priced BOM, including the motor and applicable panel, manifold and tank. Compare with the previously accepted RM26,410 case where the selected configuration is the same.
2. Exercise a route that creates a Pumpset only. Wait beyond 500 ms and verify it stays populated; an unrelated saved System must not open. Click the orange System button explicitly and verify it transfers the selected Pumpset.
3. After a successful addition, navigate to another page or open a different draft before 500 ms. Confirm it stays open and draft saving still works. Repeat from the applicable OEM Product routes, and smoke-test CHC C4, CHC C6 and BFI complete System routes.

For prior Stock Code acceptance, use existing stock rows for read-only checks and an isolated environment for edits, clearing or duplicate-code tests.

1. Open Stock Code, confirm the light-grey button, one series selector and counters for the selected series. Choose the largest series. Scroll down and back, page forward and backward, and search for a model and a Stock Code beyond the first page. Repeat entering and leaving the tab. Confirm Safari remains on the page without a recovery reload.
2. Verify the table occupies about half the desktop content width, both columns are equal, and headings, values and edit inputs align left across series. Check the narrow layout. Hold the button beside Refresh for three seconds and confirm Save All takes its place.
3. Enter edits on separate pages. Attempt a series switch and a refresh, then cancel each prompt and check the draft is retained. Repeat with discard confirmed in the isolated environment. Use Save All on two models, refresh, reopen, edit an existing code and clear it, and verify persistence. Check that the same code can find both independent models in KeyStock and Quick Stock Check, including the parenthesized code on their stock cards. Confirm a read-only user cannot enter edit mode.
4. Reopen the VMS 32-5 audit and reconcile RM3,930 Assembly and RM3,990 Individual. Check the separate deduction, source-cost floor and rounding rows. The acceptance report lists the expected values and the remaining authenticated commercial, browser, role and PDF checks.

See `README_UPGRADE_V50213.md` for the application rollback and `MIGRATION_COMPATIBILITY_V50213.md` for the completed database status.
