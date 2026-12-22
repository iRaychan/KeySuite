# KeySuite V5.02.18 — local upgrade

The authoritative baseline is the original KeySuite V5.02.17 FULL ZIP. Its SHA-256 is `a47d14755328a8ef0a11aa13f88144059901bc27f58d2adff5fe5976f78a4e69`. The V5.02.18 FULL ZIP can be extracted on its own. The UPGRADE ZIP contains replacements and new files for that exact V5.02.17 baseline.

## Test on a Mac

1. In the release download directory, run `shasum -a 256 -c SHA256SUMS.txt` if you have all listed files. For a split-only download, check the parts against the corresponding lines in that manifest, then run:

   ```sh
   cat KeySuite_V5.02.18_FULL.zip.part01 KeySuite_V5.02.18_FULL.zip.part02 KeySuite_V5.02.18_FULL.zip.part03 > KeySuite_V5.02.18_FULL.zip
   shasum -a 256 KeySuite_V5.02.18_FULL.zip
   unzip -tq KeySuite_V5.02.18_FULL.zip
   ```

2. Extract FULL into an empty folder, or extract V5.02.17 FULL into an empty folder and overlay UPGRADE. From that folder, run `python3 -m http.server 8765 --bind 127.0.0.1`. Use `http://127.0.0.1:8765` in a fresh Safari private window or Chrome profile. Connect the application only to your isolated existing test database before signing in or saving. A fresh browser session avoids loading a previous service-worker cache.
3. To reproduce the isolated automated checks, install Node.js, Playwright and PGlite in a separate test directory. Set `NODE_PATH` to its `node_modules` if needed. The stock ledger test also uses the existing `development-v50201/tests` fixture via `KEYSTOCK_TEST_FIXTURES`. Run the following from the extracted candidate:

   ```sh
   node tests/verify-v50218-cost-access.cjs
   node tests/verify-v50218-browser.cjs --webkit
   KEYSUITE_CHROMIUM='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' node tests/verify-v50218-browser.cjs
   node tests/verify-v50216-pricelist-links.cjs
   node tests/verify-bhi-browser.cjs
   node tests/verify-bhi-bsi-pump-stock.cjs
   node tests/verify-stock-movement-void.cjs
   ```

4. For manual Safari acceptance, open Stock Check and expand a BHI model and a BSI model, then check one exact SKU from each. In a signed-in isolated workspace, test a sealed and an editable quotation using Costing and quote-history-only roles. Print a quotation with a long customer name using Safari’s print dialog. WebKit automation exercises the web layout, while the native Save as PDF dialog is a separate manual check.

## Database and Pages after separate approval

Only Bug 004 requires new SQL. Inspect `20261222090425_v50218_saved_quotation_cost.sql` and the acceptance report before approval. In the isolated database, first confirm that the current quotation RPC signatures match production and the prior V5.02.17 catalogue migration is already installed. Apply only the new SQL by itself. The retained older migrations in FULL are baseline assets, including the optional Stock Out correction.

Before applying to production, take a recovery point and capture the installed quotation RPC definitions, owners and grants. Reconcile the current and archived quotation counts, document IDs/statuses, selling totals, item counts, and captured-evidence counts before and after. A schema-only migration should produce identical results. Verify authenticated quote-only, assigned Costing, out-of-scope brand/customer, other-tenant and stock-cost-withheld accounts on the actual API. Include archived and sealed records, resave and revise in the isolated environment, and confirm normal quotations still open and prices do not change. The new Costing UI and SQL should be released together after acceptance. GitHub Pages requires the upgraded frontend for all five bugs.

The rollback SQL restores the original quotation function names and permissions from the migration’s private catalogue. It does not restore or rewrite quote documents. Rehearse it in isolation. Restoring the earlier API reintroduces its historical raw-cost response behavior, so database rollback needs an explicit release decision. If there is an application problem, assess a frontend-only rollback with the response filtering still in force first. The optional Stock Out migration is outside this release.
