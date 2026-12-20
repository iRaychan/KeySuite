# KeySuite V5.02.14 Phase 02 acceptance

**Local candidate. Managed staging remains pending approval.**

| Bug | Status | Verified locally | Remaining staging acceptance |
| --- | --- | --- | --- |
| 001 Exact BSI stock configuration | PASS | Isolated PostgreSQL accepted approved seal/elastomer configurations and rejected empty and invalid variants and unknown SKUs on insert and update. The fixture exercised the corrected BSI receipt entry point and the preserved BFI route. | Exercise normal receiving, legacy opening stock, corrections, adjustments and reconfiguration through the authenticated KeyStock endpoints. |
| 002 Staff and customer authority | PASS | Isolated PostgreSQL exercised B.G.Reich All Series, BSI-only, partial-series and cross-tenant roles. The production customer-authority function with the proposed patch retained explicit BSI approval and resolved Live-linked approval without updating the stored preferences. | Verify the actual authenticated account and customer profiles in staging. |
| 003 BSI commercial authority and confidentiality | PASS | Isolated PostgreSQL rejected unauthorized direct table and function requests, protected historical costing references, and permitted authorized Price List access and BSI quotation saves. The canonical and legacy stores returned the same sanitized line. Chrome and WebKit covered the five-slot Product layout, restricted actions and permitted Price List controls. | Exercise signed-in PostgREST requests and the full mixed quotation save, seal, reopen, revision, audit and PDF workflow. |
| 004 Before-use rollback | PASS | Isolated PostgreSQL refused rollback with persistent records and changed function metadata. An unused installation reversed successfully and the verified prior definitions were restored. | Rehearse on the approved isolated staging database before commercial use. |
| Managed release | PENDING APPROVAL | The local UPGRADE reproduces the FULL application from the approved V5.02.13 archive. The existing Stock Code SQL is byte-identical in FULL. | Approve and run authenticated staging. Production and GitHub deployment remain separate decisions. |

PASS describes the evidence in its row. Production inspection was read-only. Browser fixtures used mock responses. Database fixture coverage involved real PostgreSQL role, RLS, and trigger execution with simplified preexisting environment tables and permission adapters. The canonical and legacy quotation writers, customer authority function and stock purchase-cost RPC used the read-only production definitions.

## Commercial scope retained

The BSI and BSIN catalogue has 53 base models across 11 sub-series and 198 material-and-phase SKUs. Both materials support single phase through 3 HP inclusive and use the T suffix for three-phase models. Source prices start unset and rarity defaults to Many. The complete-pump costing and quotation descriptions include the motor. The approved Price List layout, five Product slots, KeyStock and Stock Code integration and Quick Stock Check are retained. Curves, automatic Assembly, engineering selection, drawings and technical PDFs are deferred for BSI.

## Acceptance still open

- Full authenticated PostgREST requests for each staging role, including permissions, tenant isolation and role revocation.
- Live KeyStock receiving, legacy opening balances, stock corrections, adjustments and reconfiguration through their normal API entry points.
- Native Safari and Edge, final generated commercial PDF, and the end-to-end historical Costing Audit dialog using real authorized access.
- V5.02.13 application-only fallback after test BSI records exist. Keep BSI data and evidence during fallback.

See the [Phase 02 verification matrix](PHASE02_CORRECTIVE_VERIFICATION_V50214.md) for specific roles and test boundaries.
