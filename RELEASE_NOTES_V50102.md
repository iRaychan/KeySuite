# KeySuite V5.01.02

Based on the supplied KeySuite V5.01.01 full archive. Apply the upgrade over that release or use the full package. This update uses the existing V5.01.01 Supabase schema.

| Report | Behavior |
| --- | --- |
| 001 · Staff Management | If customer pricing still references the Staff profile, the page gives a readable message and identifies visible linked customers. Deletion remains blocked while a reference exists. |
| 002 · Customers | Same-name search results share one heading. Each original customer record remains selectable by its assigned user and classification. Search also matches those fields. |
| 003 · VMS round and oval | Oval quotations show the threaded connection dimensions and `** Oval Connection **`. Round quotations use the DN dimensions. Models that only allow round connections retain that restriction. |
| 004 · Standalone motor | The model reads `MOTOR 3BM50-4` for the example. The description includes the selling brand and mounting, using B3 for the standard motor when there is no explicit mounting value. |
| 005 · Standalone ES baseplate and coupling | With ES 80-26 and 50 HP, 2 Pole, the descriptions read `Baseplate for ES 80-26 c/w 50HP 2P` and `Pin & Bush Coupling for ES 80-26 c/w 50HP 2P`. The baseplate size and coupling code remain in Model / Item. Shaft information is off by default in new standalone coupling quotations and can be enabled. |

Chrome verified the customer and Staff interactions, the three standalone component paths, round and oval VMS output, the shaft toggle and quotation serialization/reopen with local fixtures. The Staff database and pricing regression suites also passed. Two older checks for tyre-coupling bore and equal-source-price motor upgrades fail identically on the V5.01.01 baseline.
