# KeySuite V5.01.05 Phase 002

Baseline and upgrade source are KeySuite V5.01.04 FULL. This is a local release package. GitHub, hosted Supabase, and production data were untouched.

- Engine remains available as a driver and commercial product. Quick Pump Selection filters Motor and Engine from the shared hydraulic registry used for settings, saved preferences, and Flow and Head selection.
- ES and ISO show the selected Engine RPM in a read-only field and hide Motor Voltage in Engine mode. The Engine dropdown uses the Motor warning style. Existing driver sizing and hydraulic calculations are retained.
- The Engine V1.1 shaft diameters enable the existing Flexible Coupling compatibility checks. The Baseplate panel shows fabrication cost while identifying an unpriced water tank. Incomplete automatic sets are blocked from System and Quote.
- ES and ISO share the five Tank Size prices. Full-access Owners unlock and save the panel using the three-second hold. A blank remains unconfigured and zero is a saved price. Water Cooled assemblies can override the mapped size. The override is stored in the existing Baseplate pricing configuration and reset on driver replacement. Air Cooled assemblies use the built-in tank.
- System grouping retains individual Engine BOM component rounding and applies its existing shared fuel allocation without charging the Engine tank again.

The upgrade overlays the V5.01.04 application directory. Apply the included `v50105_engine_v11` migration after the V5.01.04 Engine migration when separately approved. No schema replacement is needed for tank overrides. Existing tank, Engine and commercial pricing rules still apply. Existing ISO cost-book inputs must be configured before ISO fabrication can be priced. BGJ Engine frame and geometry inputs remain unavailable.

See `ENGINE_VALIDATION_V50105.md` for source reconciliation, `REGRESSION_V50105.md` for outcomes and coverage limits, and `MODIFIED_FILES_V50105.txt` for the upgrade inventory.
