# Known limitations and outstanding checks

- Neither workbook supplies dimension values or verified performance data. BGH and BGSH are commercial-only series.
- Both Pricelists start without source prices or USD/RMB multipliers. Authorized users need to enter valid inputs, and customers need the applicable assigned category and series price permission.
- The database fixture used the real V5.02.24 function definitions with stubbed surrounding services. A complete isolated deployment is needed to test native account permissions, persistent sessions, quotation save/reopen/revise and PDF generation, full stock lifecycle and all saved-evidence paths.
- Native SafariDriver did not start a session. Chrome and automated WebKit fixtures passed.
- The new series share the existing model-level Stock Code design. The item key plus phase link identify a distinct configuration for quantities, stock events and costing.
- Wider rows retain the same action grid and scroll horizontally when needed to keep the model, ratings, ports and actions on one line.
