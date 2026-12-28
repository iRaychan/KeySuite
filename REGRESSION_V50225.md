# V5.02.25 targeted regression

| Series | Status | Coverage |
|---|---|---|
| BFI | PASS | Existing automated WebKit Quick Stock test passed on baseline and candidate, including BFI/BFIN naming, counts, deduplication, filtering and navigation state. |
| BFI-A | NOT TESTED | Dedicated runtime source compared byte-for-byte. No signed-in Product, pricing or stock regression was exercised. |
| BHI | PASS | Existing Quick Stock test passed. Flat Stock Check fixture still rendered the BHI row using the same shared table and row renderer. |
| BSI / BSIN | PASS | Existing Quick Stock test passed for BSI/BSIN exact names. Dedicated module source compared byte-for-byte. |
| BRH | PASS | Existing Quick Stock test passed for exact BRH search and exclusion of unsupported BRH 3Ph. Product module source compared byte-for-byte. |
| BDX / 2BDX | PASS | Dedicated module and V5.02.24 migration compared byte-for-byte. Browser fixture confirmed the flat Stock Check display and unchanged values and card-link keys for two recorded phases. |
| DP | NOT TESTED | Dedicated runtime module compared byte-for-byte. V5.02.23 SQL and existing DP branches retained. No end-to-end DP regression was exercised. |
| Old V5.00.47 registry snapshot | FAIL on baseline and candidate | Hard-coded original family list diverges from V5.02.24 before this release. The test begins by asserting the original list. No previous bug was reopened. |
| Static Pages build | PASS | Local build emitted 482 site files, checked 755 existing reference edges, and reported 72 inherited unresolved literals. |

PASS statuses above apply to the listed coverage only. Full signed-in regression for these series was not exercised.
