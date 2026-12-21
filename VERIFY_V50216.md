# Targeted verification

Baseline was GitHub main commit `e96787cea1e0afc926c3bb9fc6a8aff756c42d6f`.

| Check | Result |
| --- | --- |
| Read-only production preflight | Zero saved BHI/BSI series mappings, item mappings or stock configurations. Five BSI catalogue labels contained a malformed middle dot. Existing Stock Movement Void matched the deployed Phase 002 definition. |
| BHI and BSI links | Local WebKit fixture checked exact counts, display order, mapped status and catalogue-based phase availability. |
| Receiving and Product stock | Local WebKit fixture exercised independent seal and elastomer controls, exact variant selection and exact stock lookup. Distinct configuration IDs remain separate. |
| BFI | Existing saved mapping rendered as Mapped in the same WebKit fixture. |
| Data preservation | This release changes application files only. No SQL or production writes were run. |
| Stock Movement Void | Existing local SQL fixture passed against the carried-forward Phase 002 migration. |
| Production browser and receiving writes | Pending post-deployment acceptance. |
