# Upgrade V5.02.15 Phase 01 to Phase 02

Use the Phase 02 UPGRADE ZIP over the deployed Phase 01 checkout at 9f5fdc2d640043223be7a8ba5c75f5e9b47470f8. The live site's index.html matched that commit byte for byte. Verify the archive against the accompanying SHA-256 checksums. The modified files list identifies all files in the overlay. The FULL ZIP contains the complete tracked checkout with the same overlay applied.

For a separately approved release, confirm the Phase 01 database state and follow the [migration and recovery instructions](MIGRATION_ROLLBACK_V50215_PHASE02.md). Apply the single Phase 02 migration through the approved migration channel. The database change is compatible with the Phase 01 UI. Publish the updated client through the existing GitHub Pages workflow after its usual review. Open V5.02.15 in a new tab to let the Phase 02 service worker refresh the cached shell.

Confirm that BSI/BHI series highlights match BFI and Motor/Engine actions match BGJ. Verify a stock reversal only with an expressly approved test record or real correction. The version label stays V5.02.15.
