# Keylargo customer reconciliation

## Before, observed in production read-only

| Commercial account | Active customer records | Saved contacts | Pricing mode |
| --- | ---: | --- | --- |
| Ray Chan | 1 | Ray Chan | Independent. Category assigned. |
| Mee Kwan | 1 | None | Independent. No category assigned. |
| Karen | 1 | None | Independent. No category assigned. |

The three records share one tenant and the same normalized business registration and tax identifiers. Their assignments and rate rows are separate. The two empty-contact rows match the address and phone of the legacy company master. The Staff profile named MK independently has two active Fixed customer links. Those are a separate Staff pricing lifecycle issue.

## After, expected when approved changes are applied

| Measure | Before | Expected after |
| --- | ---: | ---: |
| Registered company choices for an authorized Owner | 3 in Dashboard | 1 |
| Original commercial customer accounts, assignments and rate rows | 3 | 3 |
| Saved contact names | 1 | 1 after schema upgrade, 3 after approved contact reconciliation |
| Category assignments changed by reconciliation | 0 | 0 |
| Customer IDs or quotation references remapped | 0 | 0 |

The schema computes one registered identity across all three existing accounts. The optional [contact reconciliation script](supabase/reconcile_keylargo_contacts_v50103.sql) adds the two requested names on their respective empty accounts after verifying their assigned users, registration evidence and exact row identities. It does not infer titles, telephone numbers or email addresses. Review those two names as intended external quotation contacts before approval. Re-running the script preserves existing contact arrays that already contain the intended contact and stops on a conflicting contact record.

The contact script and schema migration were not run against production. This is a read-only production baseline plus the expected after-state. The reconciliation ran twice against synthetic identifiers in isolated PostgreSQL. It retained three commercial accounts and one registered company, with three saved contacts after both runs. The data-specific live reconciliation still requires staging review.
