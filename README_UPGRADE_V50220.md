# Upgrade and rollback

Use the authoritative `KeySuite_V5.02.19_FULL.zip` with SHA-256 `89e77d255b530bf601a2ab4ce2a1e4fb1c2d473f9bb414a11239dfa7a9c12b0e`.

1. Back up the existing application tree and any local configuration. Extract the authoritative V5.02.19 FULL ZIP into a clean local test directory.
2. Extract `KeySuite_V5.02.20_UPGRADE.zip` into that same directory and allow matching files to be replaced. Preserve the folder structure. Alternatively, extract the V5.02.20 FULL ZIP into a separate clean location.
3. Serve the directory using your local test setup. Reload the browser and confirm both the sidebar and footer show V5.02.20. If an older version persists, close other test tabs and clear the service worker and cache for the local test origin, then reload.
4. Test Stock Check and Quick Stock Check using the cases in the acceptance report, then review the release locally.

V5.02.20 requires no database migration. The application assumes its existing V5.02.19 database prerequisites are installed.

To roll back, switch the test server back to the retained V5.02.19 tree or restore that version from its FULL ZIP into a clean directory. Keep your local configuration, reload, and confirm V5.02.19 in the sidebar and footer. A clean restore also removes JavaScript added by the upgrade. No SQL rollback is needed.
