# V5.01.17 → V5.01.18 local upgrade

- FULL is the complete source package. UPGRADE is the changed/new-path overlay for the exact user-supplied KeySuite V5.01.17 FULL package; no baseline path is removed.
- Preserve your environment configuration, secrets, hosting settings and database. Take an app and DB backup before any future deployment.
- See V50118_MIGRATION_README.md. Database migration first, read-only verification, then new static assets and cache revision 50118. Do not run seed/reset scripts. KeyStock V1.05 retained.
- After owner approval, extract the UPGRADE ZIP over a copy of the exact V5.01.17 app root (not into a nested directory). Review changed paths and verify the overlay before replacing the live app. FULL and UPGRADE both include the SQL migration and instructions; do not execute migration SQL by uploading static assets.
- Restore prior app assets only under the documented rollback conditions. No GitHub push, production website deploy, production Supabase migration or mutation is part of this delivery.
- Actual Windows Chrome/Edge checks are outstanding because no Windows host was available. Validate authenticated/staging access and those browsers before a production rollout.
