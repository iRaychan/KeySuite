# KeySuite V5.01.03 Phase 2

Baseline is the supplied V5.01.02 FULL archive. This build is for review and local or staging validation. Publishing and the production migration require separate approval.

- **001 Customer selection.** Dashboard, Customers and Quotation use a shared registered-company identity. Contact selection carries the original commercial account and its pricing into the quotation. Product pricing and Company Settings use the same company index with a separate commercial-account choice. Quick Selection, Pumpset and System follow the active account. Login and customer refresh no longer import customer rows.
- **002 Staff deletion.** The Owner gets a server-generated list of affected customers, including archived ones, before confirming. Live pricing is captured as Fixed and existing Fixed pricing is retained. The database detaches and deletes the Staff pricing profile atomically.
- **003 ES and ISO Baseplate.** Cost, Assembly and Quote share the standard Product action row. The calculator and quotation pricing use the existing formulas and inputs.
- **004 Pole wording.** Generated motor specifications display 2Pole, 4Pole, 6Pole and 8Pole as applicable. Standalone B3 and coupled pumpset wording retain their respective configurations. The print templates use the saved quotation descriptions.

See [database validation and rollback](DATABASE_V50103.md), [investigation](ROOT_CAUSE_V50103.md), [reconciliation](CUSTOMER_RECONCILIATION_V50103.md) and [test results](REGRESSION_V50103.md).
