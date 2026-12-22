# Add Stock performance

The V5.02.18 Series change synchronously resolved option ownership through model lookups that rebuilt and sorted the full catalogue. It repeated that work for every model and configuration, generated an unused datalist, and repeated the same preparation on subsequent series switches. The catalogue was already loaded when Add Stock opened.

V5.02.19 uses the loaded snapshot, indexes applicable groups and mappings, prepares only the selected series, and caches the result for the current form. Refresh, successful save and authentication changes replace the form and its cache. For a first selection, the loading state is available before preparation. A generation check rejects outdated work after a subsequent selection or navigation. Save is disabled during preparation and the existing server request ID and submission guard remain in use.

## Observed times

Chrome and Playwright WebKit on an Apple Silicon Mac. Same isolated 3,275-model fixture before and after, three runs per engine. The baseline script matched the copy in the authoritative V5.02.18 FULL ZIP. Times are the worst observed per measurement, in milliseconds. Selection response is synchronous handler time. Configuration readiness is measured from the Series change through the next observed ready state. This isolates the reported post-selection delay and excludes initial sign-in and catalogue download.

| Browser | V5.02.18 response | V5.02.19 response | V5.02.18 first load | V5.02.19 first load | V5.02.18 repeat BHI | V5.02.19 cached BHI |
|---|---:|---:|---:|---:|---:|---:|
| macOS Chrome | 1,243.5 | 0.3 | 1,243.5 | 34.7 | 638.4 | 0.3 |
| macOS WebKit automation | 1,432 | 1 | 1,432 | 34 | 735 | 1 |

- PASS in the isolated fixture against the 300 ms response, 2,000 ms initial and 500 ms cached budgets.
- BLOCKED native Safari. A local Safari WebDriver session timed out before the benchmark could run. WebKit automation is listed separately.
- NOT TESTED Windows Chrome, Windows Edge, and authenticated end-to-end timings against a hosted database.

Run `node tests/verify-v50219-receive.cjs` with the prior release checked out in the sibling `development-v50218-phase01` directory, or set `KEYSUITE_BASELINE` to an extracted V5.02.18 FULL ZIP. Use `--webkit` for the WebKit measurements.
