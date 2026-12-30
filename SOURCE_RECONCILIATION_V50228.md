# V5.02.28 source workbook reconciliation

| Series | Evidence | Applied interpretation |
| --- | --- | --- |
| BSV | BSV Data K9 already contains the amended float-switch line. Quotation examples in the workbook have specification discrepancies, including 1.5 HP in the 32G05 example and a G3 outlet in the 100G30 example. The master also lists 2.20 kW for 100G30 where the existing application lists 1.5 kW. | The release updates the float-switch text only. All pre-existing BSV specifications, price and stock identifiers are preserved. |
| BKP-A | Master B4:G8 and Pricelist C4:E8 contain five models and no entered source amounts. | 240 V only, unsuffixed. G1½ is used for both connections on 150 only. |
| BPF | BPF master B4:D4 gives BPF 45, 0.33 kW, 0.45 HP. Pricelist C4 says BPF 40 and Description C5 says 0.4 HP. | The approved master values take precedence. BPF 45 / 45T both use 0.45 HP. |
| BSS | BSS Data B4:G15 contains the 12 BSS models and connections. Its K:L examples and the Price Column list were copied from BSV. The BSS G and F examples on Description are consistent with the approved model rules. | Twelve base models with MA and T slots, correct G or DN outlet and no assumed pressure. The BSV amounts and examples are excluded. |
| JET | Jet master B4:G6 gives the three base models. The dedicated Description confirms M and T suffixes. Pricelist amounts are blank. | Three base models each with M and T, 8 Bar, G1 connections and no copied pricing. |

All four introduced series default to Many. The reviewed workbooks were used as source evidence and kept unchanged.
