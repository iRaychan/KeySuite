# Bug 004 — Multistage model sorting

One comparator handles the CHC group, total stages, descending small impellers and same-model phase. The CHC Product/Pricelist and KeyStock Stock Check/Stock Code/model pickers use it. Stock Code sorts its source list before filtering and pagination. CR/CRS/CRN, KV variants, BFI/BFIN, BHI, BSI/BSIN and BGH/BGCH use numeric catalogue ordering, without applying CHC suffix interpretation to other families. Existing BFI-A storage is single-phase and uses the existing naturally ordered model path. BSW-G uses explicit MA/M/T order.

Automated WebKit checked the complete specified CHC 64 sequence, stage 2 before 10, and selection-preserving Quick Stock searches. This is a catalogue ordering change. Engineering suitability ranking, historical chronological queries, model data, and Stock Code mapping keys were not edited for Bug 004. The signed-in Stock Code edit-and-save and all native Safari catalogue screens remain untested.
