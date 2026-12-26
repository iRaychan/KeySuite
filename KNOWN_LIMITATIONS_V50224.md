# Known limitations and outstanding checks

- Curves, dimensions, duty points, engineering Selection, Dashboard Quick Pump Selection and technical curve PDFs are unavailable for BDX. The supplied workbook has blank dimension columns and contains no verified performance data.
- Initial currency rates and source prices are unset. A category and valid enabled source are needed for commercial pricing. Source prices must be entered per supported phase.
- The two Description worksheet 2BDX examples omit the leading 2. The catalogue identity was used for display and commercial descriptions.
- Browser checks used isolated fixtures for price and stock responses. They did not validate signed-in Supabase workflows, real PDF rendering, or a full inventory lifecycle.
- The old product-family snapshot expects a pre-V5.02.23 series list. Legacy BFI-A and BRH browser fixtures also fail at the same checks on V5.02.23. See the regression report.
- Production verification and deployment remain pending approval.
