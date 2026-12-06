# KeySuite V5.01.09 corrective build

Local review build based on the supplied KeySuite V5.01.08 FULL archive. The baseline SHA-256 is `65db6171beb9b4d4319719a1ae30e2a8c36ada46a182bee74e2c159705ff7898`.

- Validate Motor, Engine and Bare Shaft configurations according to the selected driver. Engine routing carries the catalogue identity, rated RPM, HP, Engine Type, accessories and separate pump operating RPM.
- Give the Engine driver position its own labels and fit the Battery & Cable control on a separate row. Changing accessories updates that driver entry in place. Changing the Engine model still requires replacement confirmation.
- Share C-Channel material price, labour and MISC across ES, ISO and HSC. The existing family and driver fabrication inputs still determine quantities and geometry. The migration preserves configured zeroes and reports conflicting legacy entries.
- Add optional rarity to all five Tank Sizes and both Battery & Cable options. Existing amounts retain their previous pricing behavior until a rarity is configured. The Tank stays in the Baseplate cost and Battery & Cable stays in the Engine cost.
- Use the ES layout for HSC Selection and Product Curve. Product Curve has one permission-gated Cost action, Plot, a Back control and only the speeds found in valid source data.
- Group HSC by discharge size in the Product list and Baseplate model picker. Reserve the Curve action slot for models without hydraulic data, following the BSW layout.

See `REGRESSION_V50109.md` for evidence and coverage limits, `MODIFIED_FILES_V50109.txt` for changed files and `DEPLOYMENT_V50109.md` for the approval-gated rollout.
