# KeySuite V5.02.08 | Phase 02 release review

V5.02.08 is a local release candidate based on the supplied V5.02.07 FULL archive. It requires no database migration or seed.

## Fixes

- The ISO selector now supplies the undersized-motor check used by its manual HP dropdown. The same manual setting flows through Selected Performance, Pumpset dimensions, quote transfer and the technical datasheet. Hydraulic curve and absorbed-power calculations are unchanged.
- Repeated Dashboard Quick Selection can render ISO alternatives with a retained manual HP setting and answer within the existing deadline. Brand / Series rules and the response timeout are unchanged.
- KeySuite’s **Back to Selection** returns to the recorded selector page, preserving the live ISO configuration. Safari’s own history navigation retains its separate browser behavior.
- The quotation editor compares its current contents with its last loaded or successfully saved version. Adding a pump to an existing saved quotation displays **Unsaved changes**. It returns to **Saved** after a confirmed save or when the editor matches the saved version again.

## Acceptance check

Isolated Chromium and WebKit both passed the flow on ISO 125-100-400 at **37 L/s @ 554 kPa**, 50 Hz, IE3, Flexible:

1. Open the existing fixture quotation with the 60 HP selection and return using **Back to Selection**.
2. Change to 50 HP. Selected Performance shows 37 kW / 50 HP and Pumpset shows 3BM50-4, frame 225S-4. The pump curve and absorbed power remain unchanged at 30.47 kW.
3. Press **Quote**. The new line uses the 50 HP description and motor, the corresponding FCL 224 flexible coupling with a 60 mm motor shaft, and a BOM containing the pump, motor, coupling and baseplate. The total recalculates from RM 9,380 to RM 8,500 using fixture pricing. These amounts are test values.
4. Return to Dashboard and run **Check Pumps** three times at the same duty. All runs show ISO results. Reselect ISO 125-100-400 and confirm its 50 HP setting.
5. Render the technical datasheet in a fresh selector and confirm it restores 3BM50-4.
6. Verify the transfer leaves the existing history snapshot unchanged and marks the editor **Unsaved changes**. Verify a simulated failed Save keeps that badge, a confirmed Save clears it, and changing then restoring an SST value toggles it correctly.

The fixture exercises the real Dashboard, ISO selector, Quote transfer, motor resolution, coupling selection, BOM and quotation editor. It uses test pricing, fabrication cost and save responses. Authenticated staging, native Safari and live customer prices remain unverified for this candidate.

The FULL ZIP is a complete copy of the local candidate. The UPGRADE ZIP overlays the matching V5.02.07 FULL archive. Application and database deployment remain pending.
