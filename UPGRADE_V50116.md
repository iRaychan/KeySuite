# V5.01.16 upgrade instructions

Baseline: **KeySuite_V5.01.15_FULL.zip** (SHA-256: `2902d2c75372321261659e5aadb3d2db893cd5d26f68feaf26133dff4810b34a`).

- FULL is a complete versioned build with original source paths preserved.
- UPGRADE is a root-relative overlay of every added or changed path against the exact baseline. Extract over a copy of the V5.01.15 root; no deletions or directory restructuring are required.
- The Supabase package contains the new migration, read-only verification, rollback and operational instructions. It must not be applied until separately authorized for the target environment.
- Do not upload the candidate to GitHub or alter production stock/quotations during review.
- Check `PACKAGE_VERIFICATION.txt` in the delivery directory. It proves byte-for-byte equality between FULL and baseline + overlay, archive integrity and unchanged protected engineering sources.
- See the release notes, root-cause report and regression matrix before release approval. Refresh the site after any approved installation to replace cached V5.01.15 browser assets.
