# Changed files — V5.01.18 Phase 004

Compared to the exact user-supplied V5.01.17 FULL. No original file was removed.

| Path | Change | Purpose |
|---|---|---|
| `CHANGED_FILES_V50118.md` | Added | Verification, release or upgrade documentation |
| `KeySuite_V5.01.18_RELEASE_NOTES.md` | Added | Verification, release or upgrade documentation |
| `KeySuite_V5.01.18_ROOT_CAUSE_REPORT.md` | Added | Verification, release or upgrade documentation |
| `KeySuite_V5.01.18_TEST_REPORT.md` | Added | Verification, release or upgrade documentation |
| `RELEASE.json` | Modified | Release metadata/version |
| `ROLLBACK_V50118.sql` | Added | Guarded prior API rollback before use; retain additive schema/history. |
| `UPGRADE_V50118.md` | Added | Verification, release or upgrade documentation |
| `V50118_MIGRATION_README.md` | Added | Verification, release or upgrade documentation |
| `VERIFY_V50118.sql` | Added | Read-only reconciliation and RLS checks. |
| `VERSION.txt` | Modified | Release metadata/version |
| `es-configuration-order.js` | Added | Shared canonical ES option order and material/seal adapter. |
| `index.html` | Modified | Load shared ES adapter; versioned asset references. |
| `keystock-v100.css` | Modified | Scoped semantic colors, row sizing, history columns, date editor and shared fields. |
| `keystock-v100.js` | Modified | KeyStock workflows, shared dispatch context, calendar/display, grouping and receiving. |
| `manifest.json` | Modified | Release metadata/version |
| `product.js` | Modified | ES Product dropdown adapter; no curve or price data changes. |
| `release-version.js` | Modified | Release metadata/version |
| `selector-es/index.html` | Modified | Load ordering adapter; synchronize programmatic material and seal changes. |
| `supabase/migrations/20261211113000_v50118_stock_workflows.sql` | Added | Append-only historical linking, guarded restores, per-row receipts, optional reservation PO. |
| `sw.js` | Modified | Cache revision and shared helper dependency. |
| `tests/v50116-commercial-browser.cjs` | Modified | Update legacy UI interaction assertions for approved new reservation/date form. |
| `tests/v50116-pdf.cjs` | Modified | Add scoped history/old date assertions and avoid fixture row leakage. |
| `tests/v50118-brand-calculation.cjs` | Added | Targeted current protected commercial/brand calculation fixture. |
| `tests/v50118-browser-check.js` | Added | All Phase 004 and add-on assertions against actual markup and JS. |
| `tests/v50118-browser-fixture.cjs` | Added | Synthetic loopback fixture and browser report logger. |
| `tests/v50118-db.cjs` | Added | Actual isolated migration, transaction, integrity, permission, and rollback checks. |
| `tests/v50118-fuel-calculation.cjs` | Added | Targeted current shared/non-shared fuel calculation fixture. |
| `tools/package_v50118.py` | Added | Exact baseline overlay, CRC and SHA verification. |

## File SHA-256 (all changed paths except this self-referential manifest)

```text
8fa5f7dc932f55f28dd28733473617bc1814a599d9ac91ef1b1f842509eb9414  KeySuite_V5.01.18_RELEASE_NOTES.md
c6e5bb9a89e32ccc9fdef37e99279e1ea52b1c4cd8a22d4e95880e1cfa7c8097  KeySuite_V5.01.18_ROOT_CAUSE_REPORT.md
681fb02141c246d5ffee130fa27044a21aae198b9dad7a7606158c1c22fa2810  KeySuite_V5.01.18_TEST_REPORT.md
d704670b3dc425d7f0fd3c2852aa6e1393e6b0158e64c12c0fedefae939860be  RELEASE.json
db9b6bd25353ed21fcb2384ce60205f7bb3d0e9cdeb5766638caa22f457ce4b8  ROLLBACK_V50118.sql
a2df0656aa1264a5226e41c83b1702450f3a4c798b07c53be6231b8b67e43b18  UPGRADE_V50118.md
d87e85fdca966728453d7d560a62c00934f7e6139f9f045e6219a061b80b77f4  V50118_MIGRATION_README.md
978de555096af09ed86164dd904621ae3f5ccbe5ae8a75c51ed805c86224ae93  VERIFY_V50118.sql
71e1f0ba27d59d83c1092aa29e742b9b110194aba6063a528a4e9dc5b52c4a61  VERSION.txt
1884166ad09f57c1de027822d0daab479a2c925185e60fe41b7ae3df0f595656  es-configuration-order.js
d4d4c28fcecbbac52b646812dfef8cd6e49c9a1f0d800c064a8f007c107778db  index.html
d653e92c17d1e0ee865b7a9d8d62ca11ad5ac27e5ef349dd15d350da1808bddd  keystock-v100.css
a9446b49a4b7ef13bb1bbba11cf6eca75f94d1afe82e753b324f876aaa3c4155  keystock-v100.js
0e5547e3997fcd36b3b86551bd20abbb7ca2fa44c54c79fe65c121b6668f09cd  manifest.json
5fcf2cfbf2cb42f44017530ace9ac9004211216b4a7102f7358cbe76a8cf72e5  product.js
67e6404bf5d003013aec6a02214744a624d02e544a72cc4a0429e6b4dd16bc74  release-version.js
6ec1a7284189ffa6a0a85943b7ff4f0b2de0448290fc34f0056d9c23fe2e014c  selector-es/index.html
1e7fe30e53ffba130d1012e4e4d211f6021b33c4f61cf4ff992a34f07c843300  supabase/migrations/20261211113000_v50118_stock_workflows.sql
2eca0bb38418147ed1301f96ad6bdbcc901202f5c1c1499dea3733e83c1ff959  sw.js
5f5faea336b55af0f66623e0059e389bed85b8290dc4dc3bd791ee0f0a3135f0  tests/v50116-commercial-browser.cjs
0e2be99c45b183daf6e149755c2d9bdad5bfddb3a26899e63cdc02a1975d2d10  tests/v50116-pdf.cjs
aefe50054c2929914199fe4be87140b44dd61503a281219a2bcb4d6502118167  tests/v50118-brand-calculation.cjs
be00e32a35a70b6810ddb5d8378499bb250997b39ca413941c9ed93711784a99  tests/v50118-browser-check.js
6db1d6b28f08a83dc3dbdac1a98c6826e56421e120e3581be65046536a5bd852  tests/v50118-browser-fixture.cjs
35da34851d13540811baf70d3ab38860a7a75a3c60fb316da08f583eff84f085  tests/v50118-db.cjs
e701c5f836168078d75cab7d0993bfa8e3738bf5c7df8a272e4b83847091f268  tests/v50118-fuel-calculation.cjs
b1aa7528d9e284a4ac4663bff89232e5c53337613ce7fd9e5397e6f4e9713b49  tools/package_v50118.py
```

All other baseline files (including catalogue, pricing, hydraulic datasets, quotation templates and non-ES selector sources) are byte-identical.
