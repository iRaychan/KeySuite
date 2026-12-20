# Upgrade V5.02.13 to V5.02.14 Phase 02

Use the approved V5.02.13 FULL application with the Assembly navigation fix. Its repository merge is `20f00964ef58c5dc5567ae5244f1bb0353120ec4`. Overlay the Phase 02 UPGRADE ZIP at the application root or extract the Phase 02 FULL ZIP into a clean directory. Keep the repository’s existing Pages workflow files. Compare the changed files with the supplied manifest.

Use `supabase/migrations/20261220190000_v50214_bsi_option_a.sql` as the sole BSI migration. Retire the Phase 01 ZIPs and remove the superseded Phase 01 BSI SQL from any local candidate tree before staging the Phase 02 files. If an environment already ran Phase 01 under any migration version, stop for a reviewed upgrade that preserves its data.

**Existing production users must not rerun Stock Code migration `20261219064253`.** It is already installed in production and is included, byte-for-byte, in the FULL archive for clean installations. The UPGRADE omits it.

See [migration and rollback](MIGRATION_ROLLBACK_V50214_PHASE02.md) and the [acceptance report](KeySuite_V5.02.14_ACCEPTANCE.md) before managed staging. Apply only the named migration after explicit approval and check the existing authenticated roles in staging before any release. Treat the release ZIPs as local candidates.
