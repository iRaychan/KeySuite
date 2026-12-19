# Update the existing V5.02.13-testing branch

Open PR #3 was verified against head `7269016918ed8dfb6d1c50ce27a60f397b7019c8` on `V5.02.13-testing`, targeting `main`. Every Replace path in the final overlay matched the supplied V5.02.13 baseline at that head. The branch already has the production-numbered Stock Code migration and rollback. The obsolete filename is absent.

1. Open the existing testing branch in a local checkout. Confirm its head. If it has changed, review the difference before overlaying.
2. Extract the final corrective UPGRADE at the repository root. Use `MODIFIED_FILES_V50213.txt` to confirm the two Add files and eleven Replace files. The verified branch needs zero deletions. Review the local diff and commit only these files to the existing testing branch when ready. The existing PR receives that commit.
3. Check GitHub Actions on PR #3. Keep the PR open until native Safari acceptance, review of the outstanding items and explicit final approval.
4. After that approval, merge the existing PR into `main`. Verify the public GitHub Pages deployment serves V5.02.13 and loads the `50213-final` assets. The Stock Code production migration is already complete.

## Native Safari targeted manual acceptance

Use native Safari and the accepted local HTTP setup or an authorized authenticated preview. Use existing stock rows for read-only checks and an isolated environment for edits, clearing or duplicate-code tests.

1. Open Stock Code, confirm the light-grey button, one series selector and counters for the selected series. Choose the largest series. Scroll down and back, page forward and backward, and search for a model and a Stock Code beyond the first page. Repeat entering and leaving the tab. Confirm Safari remains on the page without a recovery reload.
2. Verify the table occupies about half the desktop content width, both columns are equal, and headings, values and edit inputs align left across series. Check the narrow layout. Hold the button beside Refresh for three seconds and confirm Save All takes its place.
3. Enter edits on separate pages. Attempt a series switch and a refresh, then cancel each prompt and check the draft is retained. Repeat with discard confirmed in the isolated environment. Use Save All on two models, refresh, reopen, edit an existing code and clear it, and verify persistence. Check that the same code can find both independent models in KeyStock and Quick Stock Check, including the parenthesized code on their stock cards. Confirm a read-only user cannot enter edit mode.
4. Reopen the VMS 32-5 audit and reconcile RM3,930 Assembly and RM3,990 Individual. Check the separate deduction, source-cost floor and rounding rows. The acceptance report lists the expected values and the remaining authenticated commercial, browser, role and PDF checks.

See `README_UPGRADE_V50213.md` for the application rollback and `MIGRATION_COMPATIBILITY_V50213.md` for the completed database status.
