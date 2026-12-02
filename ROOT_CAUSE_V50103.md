# Phase 2 root-cause investigation

## 001 Customer identity and initialization

The customer table used one UUID for each commercial account, carrying that account’s assignment, contacts, category, rates and quote references. There was no grouping key for the registered customer enterprise. V5.01.02 grouped Customers by display name and Dashboard/Quotation independently listed every account. Matching names cannot reliably identify a company.

The Keylargo rows share a normalized registration number, tax number and tenant. Two newer rows have empty contact arrays, separate assignments and the same address and phone as the legacy company master. Their audit fields match the old application import behavior, which generated UUIDs on load, assigned each new record to the current user, and checked for existing rows only within the current user's visible results. A separate fallback could upload local customer records when a user saw no rows. The Staff profile mutation and invitation flow register Staff profile and Auth/access data respectively. The available evidence points to customer initialization after account setup. No historical insert log was used to attribute individual writes.

The new stored identity derives from tenant, registration and tax identifiers together. Rows with insufficient evidence continue to have distinct identities. Active inserts for the same registered entity and assignee check the existing visible account under a transaction lock. Contacts and commercial accounts stay on their original customer IDs. The selection UI only groups rows already returned under the actor’s existing access rules. Read-only initialization no longer inserts either legacy source. Authenticated refresh errors clear the customer list instead of switching to a local account list.

## 002 Staff profile lifecycle

The legacy Staff deletion tried to delete the profile while customer rows still referenced it. A V5.01.02 client message described the foreign-key error using a limited customer list. The live production read found two active Fixed links to MK. Neither customer had to be modified to investigate it.

The new confirmation RPC authorizes the active Owner and applies the existing Staff permissions. It lists linked rows in the tenant, detects invalid cross-tenant references and locks the profile and linked customers during confirmation. It checks profile revision and the confirmed list before any update. Live projection reuses the V5.01.01 function that writes effective category, rates, margins, automatic or overridden fuel and Role-derived Price keys. Fixed rows keep their saved values. The customer link is cleared using the existing protected projection mechanism. The profile is the only deleted row. The delete trigger also guards the old RPC path, and the removal is audited without weakening the foreign key.

## 003 Baseplate buttons

The ES and ISO calculators share one action toolbar. The Quote label wrapped because the shared toolbar used the longer Add to Quote text in the standard fixed-width button. The shared markup now declares the standard action class directly and uses Quote. Costing diagnostics still attach based on the existing permission.

## 004 Motor pole descriptions

The new standalone Baseplate and Coupling descriptions authored the pole suffix as P. Existing motor and most pump descriptions already use Pole. Shared formatting now handles typed pole values and abbreviated power/pole phrases on generated description paths. It leaves model fields, model-labelled text, stored quotations, copied items and manual prose outside the transformation. The quoted text is carried to both print templates using the existing renderer.
