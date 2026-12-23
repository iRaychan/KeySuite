# Product button standardisation

The reference is the V5.02.21 BFI Product Model Panel after the shared stock renderer attaches its five-slot grid. The work reuses `product-action-slots` and the existing stock badge implementation. Existing action handlers, permission gates and availability determine which slots are occupied.

| Reference property | Shared implementation |
| --- | --- |
| Position | Stock, Cost, Curve, Assembly, Quote. The grid reserves the five tracks. |
| Width and gap | Five equal tracks inside the existing 500 px maximum. 8 px desktop gap and 5 px compact gap. |
| Height and shape | 42 px high, 8 px corner radius, 3 px horizontal and 0 px vertical padding. |
| Typography | Existing 11–14 px responsive size. BFI computed weights are 600 for Stock and 400 for action buttons. |
| Colour and state | Navy Stock with quantity states, pink Cost, the existing enabled Curve style and a grey disabled Curve, orange Assembly, green Quote. |
| DP text columns | Model, kW / HP and actual connection sizes align across rows ahead of the same action grid. The table scrolls horizontally in narrow layouts. |

PASS. Chrome computed the same reference and candidate values at a 1,500 px viewport, including approximately 93.6 px per track and a 42 px height. Browser fixtures confirmed DP's five aligned slots, horizontal scrolling at 560 px, and BRH, BFI-A, BHI and BSI action behaviour. Individual desktop measurements for every legacy or OEM Product page remain NOT TESTED.
