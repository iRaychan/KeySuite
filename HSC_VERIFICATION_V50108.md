# HSC technical verification for V5.01.08

## Hydraulic calculation

Verification used the raw imported V5.01.07 HSC Curve row 47 stations in
`hsc-data.js` and its workbook reconciliation. The original workbook was
unavailable for a fresh read during this build. The embedded model records a
1450 rpm reference, a Flow Multiplier of 1 and Head Multiplier of 2.

The shared ES normalized least-squares fit averages duplicate flow coordinates.
It fits head to degree 2, each efficiency series to degree 6, and NPSHr to
degree 3. Efficiency is blended between the adjacent source diameters at the
same reference flow. This changes HSC's values from the previous piecewise
linear curves. Both renders sample the same evaluator used for calculations.
Brake HP is derived from hydraulic power and fitted efficiency. The power
plot starts at the first positive measured flow station because the source
does not give an absorbed power at shutoff.

For diameter ratio `d = D / 530` and speed ratio `s = RPM / 1450`,
`Qref = Q / (d^FlowMultiplier × s)` and
`H = Href(Qref) × d^HeadMultiplier × s²`. NPSHr uses the same reference
flow and the speed-squared factor. Evaluations are bounded by the source
flow range. The ES reference-flow equation and hydraulic fit stay as before.

| Quantity | Fit degree | Unique stations | RMS residual | Maximum absolute residual |
| --- | ---: | ---: | ---: | ---: |
| Head | 2 | 12 | 0.557 m | 1.189 m |
| NPSHr | 3 | 12 | 0.144 m | 0.222 m |
| Efficiency Ø530 | 6 | 12 | 1.443 pp | 3.166 pp |
| Efficiency Ø486 | 6 | 12 | 1.576 pp | 3.372 pp |
| Efficiency Ø442 | 6 | 12 | 1.785 pp | 3.956 pp |
| Efficiency Ø398 | 6 | 12 | 2.047 pp | 4.918 pp |

Reference range is 0 to 305.555556 L/s (1,100 m³/hr). At the Ø530
800 m³/hr station the fit gives 92.110689 m against 93.3 m in the source.
The Ø442 regression uses the same station after diameter scaling. A synthetic
Flow Multiplier of 1.4 and speed ratio 0.9 confirm that flow, head and speed
are each scaled once. The original imported source's independent efficiency
header ambiguity is documented in the V5.01.07 workbook reconciliation.

At 800 m³/hr and 85 m required head, HSC 250-200-520 selects Ø515 at
1450 rpm. At the duty flow it evaluates to 86.088720 m, 82.9040%,
4.214780 m NPSHr and 303.469359 Brake HP (226.297062 kW).
The zero-static-head system intersects at 804.309047 m³/hr and 85.918138 m.

## Motor sizing and specifications

The existing BEP rule applies 1.20 to 226.297062 kW, giving 271.556475 kW.
The next sufficient 4-pole IE3 row in the Motor master is `3BM420-4` at
420 HP / 315 kW. Service factor is 38.4% over the calculated shaft HP.
The 335 HP manual choice resolves to `3BM335-4`. The 270 HP choice produces
the undersized warning. An Engine uses the unrounded 271.556475 kW
equivalent × 1.10, giving 400.418394 HP required. The fixture recommends
475 HP rated at 1500 rpm while the pump remains at 1450 rpm.

For the selected Motor, the source records 1495 rated rpm, 507 A at
415 V three phase, 96% full-load efficiency, 0.90 full-load power factor,
1870 kg and frame 355L-4. The existing coupling frame shaft table lists
95 mm for 355L at 4 poles. The HSC pump shaft is 65 mm. The catalogue
omits 75% efficiency and power factor, so the report leaves those entries
unavailable. The catalogue is a 50 Hz reference. Current at other
supported supply voltages and speed at operating frequency continue to use the
existing conversions. No independent alternative-frequency ratings were supplied.

## HSC dimensions

420 HP maps to HSC frame 200 with a 90 mm gap and 19 mm bore. The existing
HSC formulas give L = 476 + 655 + 6 + 1516 = 2653 mm.
L6 = ceil(655 + 480/2 + 6 + (750 − 630)/2 + 630 + 254 + 170) = 2015 mm.
The L4 threshold gives 200 mm and L5 is 1615 mm. D is 6 × 19 mm.
W1 = max(326, max(770, 726) + 180) = 950 mm, W2 = 860 mm.
W3 = 600 mm, W4 = 500 mm and overall W = 1100 mm.
H1/H2/H3/H4 are 260/300/370/200 mm, H5 is 98 mm and overall H is 1139 mm.
Combined weight = ceil((1051 + 1870) × 1.3) = 3798 kg. Both flanges
are PN16 (16 bar), DN250 suction and DN200 discharge.

The original HSC drawing supplied with V5.01.07 is a PNG and is reused
byte-for-byte. The sample Motor performance PDF has three A4 pages with the
two-column dimension table and approximate-dimensions note. The Engine sample
has one A4 page. Both were generated from the app's report HTML and each
page was rendered and inspected.
