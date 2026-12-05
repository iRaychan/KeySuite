# KeySuite V5.01.08 corrective build

Local review release from the supplied V5.01.07 FULL ZIP, SHA-256
`9e57074c6080d172d031cca1021ec4039fff66983a5cec7c488c99a224964be4`.
Use FULL for a complete copy or overlay UPGRADE onto that baseline.

| Bug | Root cause in V5.01.07 | Correction in V5.01.08 |
| --- | --- | --- |
| 001 | Selector and Assembly options, Assembly updates and price retrieval all required optional engine starting-voltage metadata. Models without that metadata had no usable battery choice. | None, 12V and 24V are mutually exclusive manual choices. None is the default. Engine costing uses the saved price, with a blank price distinct from a configured zero. Engine carries the accessory with its existing quotation line and snapshot. |
| 002 | HSC entered through a standalone-style fixed-height iframe. The long driver row could overflow. HSC bypassed the existing polynomial evaluator when a Flow Multiplier was present. Display preference load, reset and browser storage used ES keys. | HSC uses the ES embedded layout, wraps fitting controls, and evaluates the same HSC polynomial model in charts, duty, BEP, intersection and PDF. Flow, head and speed multipliers remain independent. HSC account and device settings use HSC keys. |
| 003 | A separate model grid combined seal and material and rendered actions without the working ES row styles. | The ES layout and actions are reused. The HSC material/seal pair resolves to the existing price key. Catalogue models are grouped by first nominal size with a count, search and a Curve button that requires a hydraulic record. |
| 004 | Generic kW-to-HP values drove the selector dropdown before catalogue lookup. The 315 kW row was called 400 HP, which could not match the 420 HP Motor or HSC frame row. The generic coupling table also lacked a 420 HP row. | ES, ISO and HSC select an available Motor catalogue record for their pump pole and IE class. They use its commercial HP and kW and preserve the raw sizing requirement for Engine calculations. Coupling can resolve the actual Motor frame and HSC pump shaft. Existing workbook-assigned motors remain the basis for catalogue-defined CHC/CR pumpsets. |
| 005 | Automatic table layout sized each price column based on its contents, and accessory fields used the general full-width layout. | Tank and Battery & Cable use the existing currency field with matching compact fixed-width columns. Each has its own Save, countdown, success lock and error handling. |

The included V5.01.08 migration expands the existing display-settings family check
to include HSC. It preserves existing preference rows, ownership policies and
prices. Device settings work locally. Account sync requires this migration in the
target environment. The build and migration were tested locally.

See [technical verification](HSC_VERIFICATION_V50108.md) and the
[functional and regression report](REGRESSION_V50108.md) for measured results
and limitations.
