# V5.02.28 known limitations

- Catalogue and reporting tests passed on synthetic data. Full authenticated staging acceptance for commercial write and stock lifecycle workflows remains outstanding. This candidate is not marked production-ready.
- BKP-A, BPF, BSS and JET have commercial and stock records only. Engineering curves, dimensions and engineering selection are deferred.
- BSS maximum operating pressure is unspecified. Some opening lots and historical stock have no acquisition cost or supplier recorded. Blank costs remain unknown and are excluded from value totals.
- Suppliers with stable IDs are grouped by those IDs. Historical receipts that stored only a supplier name use the recorded name within a separate historical namespace. Two historical suppliers recorded under identical names cannot be distinguished from the available data.
- The report preserves existing per-series rounding for the grand total, including a disclosed adjustment if supplier subtotals round differently. This does not change unit acquisition costs.
- Export is bounded to 20,000 authorized supplier/configuration/cost rows before rendering. Above that limit Stock Summary still shows totals and disables export. The unknown-cost detail panel lists up to 1,000 records with the full quantity disclosed in its heading.
- No native Microsoft Excel installation was available for workbook UI verification. The exported OOXML and actual Safari download were independently checked.
- The provided brief refers to an approved preview. The supplied inputs for this turn were the five workbooks and written brief. The report follows the written layout.
