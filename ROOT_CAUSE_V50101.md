# Phase 03 root cause

## 001 · BGJ mapping

The shared frontend Price Group registry already offered BGJ, B and BCP. The installed `keysuite_save_oem_series_mapping_v41503` RPC rejected all three before persistence because its allowlist predated those series. Read-only inspection found no conflicting check constraint on the two OEM mapping tables. The migration routes the existing validator through a registered Price Group list while retaining its company and Owner/Admin checks. The Role editor now recognises mapped product families from the shared frontend registry.

BGJ's product actions built the quote and costing context with the master brand. They now use the selected BGJ context and the shared commercial identity resolver. The quote stores the source product ID and variant separately from the selling name. Customer Price Preference lists take the configured master Product entries into account even when the same family also has an OEM mapping.

## 002 · Missing selling-price prompt

The CR workflow already used `KeySuiteManualPrice.offer`, but BGJ returned an error immediately. An unpriced BGJ assembly also disabled Quote entirely. The Pumpset and System handoffs used separate price gates and could discard incomplete BOMs. Shared quotation entry now keeps the configured item and submits the user amount via the existing manual override. It checks the database Role/customer intersection before showing the prompt and again before adding the item. Stock snapshot validation skips manual selling prices. That keeps a changed stock cost from invalidating a fixed quote price.

## 003 · Missing user Brand / Series inheritance

For AAB, a read-only production query confirmed Live mode, three 1.8% Staff rates, automatic fuel, null Staff `price_keys` and an empty stored customer Price Preference. The linked Auth account had B.G.Reich all-series plus explicit G, Keylargo all-series, and O.K. Pump all-series in the V41706 Role store. The Phase 02 projection read only the Staff field and converted null to an empty array.

The new projection resolves the profile's Auth UUID to the tenant's existing Role assignment. It expands authorised wildcards against active series and preserves the existing rule requiring explicit G for non-Owners. Role and catalogue changes recalculate only the Price keys of linked Live customers. The transactional Fixed conversion retains the last effective full configuration. Restore Live uses the current assignment. The isolated fixture confirms 23 keys, including Keylargo's four house series. A separate script realigns already-linked Live records without changing pricing terms, curve selection, or Fixed and independent settings.

The database authorization RPC checks both sides of the current actor/customer intersection. Catalogue and assembly paths wired to it ask the database directly. Existing quote storage and RLS were preserved. The RPC is an operational authorization check and does not add new validation to the legacy quote persistence API.
