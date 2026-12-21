# Phase 003 changelog

- KeyStock derives BHI and BSI/BSIN Pricelist Links from the existing catalogue SKU. BHI shows BHI:1Ph and BHI:3Ph. BSI shows BSI:1Ph, BSI:3Ph, BSIN:1Ph and BSIN:3Ph in that order.
- Receiving resolves Mechanical Seal and Elastomer separately to the existing exact seal code. The SKU continues to define material and phase.
- BSI label rendering corrects malformed middle dots. Existing historical descriptions retain their stored text.
- BHI and BSI stock listings keep separate configuration IDs distinct. Product stock uses the exact SKU and seal or displays an unavailable result when the configuration is ambiguous.
