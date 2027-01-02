"""Build V5.02.31 release ZIPs and verify exact overlay on V5.02.30."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

app = Path(__file__).resolve().parents[1]
destination = app.parent / "releases-v50231"
baseline = app.parent / "releases-v50230/KeySuite_V5.02.30_FULL.zip"
baseline_sha = "409dd5ae44891d579d10a5fc894e19ba219ad578d63fa0e32f0dd731fc4740a8"
inventory = "MODIFIED_FILES_V50231.md"
verification = "PACKAGE_VERIFICATION_V50231.md"
migration = "supabase/migrations/20270102213000_v50231_pump_catalogues.sql"
previously_approved = (
    "supabase/migrations/20270101210000_v50230_bpt_bmb_hsc.sql",
    "supabase/migrations/20261230233000_stock_valuation_export_model.sql",
    "supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql",
    "stock-model-search-v50227.js",
    "stock-valuation-v50228.js",
    "pump-seal-description-v50229.js",
    "hsc.js", "hsc-data.js", "hsc-geometry.js",
    "cr-product.js", "cr-pricelist-v42854.js", "supabase/functions/shared-cr/cr-data.js",
)


def digest(path):
    with path.open("rb") as stream:
        checksum = sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            checksum.update(chunk)
        return checksum.hexdigest()


def inspect_archive(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None, path
        files = [info.filename for info in archive.infolist() if not info.is_dir()]
        assert len(files) == len(set(files)), path
        return {name: sha256(archive.read(name)).hexdigest() for name in files}


assert digest(baseline) == baseline_sha, "Incorrect V5.02.30 FULL baseline"
previous = inspect_archive(baseline)
files = {p.relative_to(app).as_posix() for p in app.rglob("*") if p.is_file()
         and not set(p.relative_to(app).parts) & {".git", "node_modules", "_site", "__pycache__", ".DS_Store"}}
files.update((inventory, verification))
assert previous.keys() <= files, "UPGRADE cannot remove baseline paths"
changes = sorted(name for name in files if name in (inventory, verification)
                 or name not in previous or digest(app / name) != previous[name])
assert migration in changes and not set(previously_approved).intersection(changes)
(app / inventory).write_text(
    "# V5.02.31 modified file inventory\n\nPaths added or replaced over V5.02.30 FULL.\n\n"
    + "".join(f"- `{name}`\n" for name in changes), encoding="utf-8")
(app / verification).write_text(
    "# V5.02.31 package verification\n\n"
    f"V5.02.30 FULL SHA-256: `{baseline_sha}`.\n\n"
    f"FULL contains {len(files)} files and UPGRADE contains {len(changes)} added or replaced files. "
    "ZIP CRCs, unique paths, per-file SHA-256 and the byte-for-byte overlay all passed.\n\n"
    "The carried-forward catalogue migrations, shared stock search and valuation writer, "
    "CR Product and Pricelist, and HSC catalogue files are byte-identical to the baseline.\n", encoding="utf-8")

destination.mkdir(exist_ok=True)
full = destination / "KeySuite_V5.02.31_FULL.zip"
upgrade = destination / "KeySuite_V5.02.31_UPGRADE.zip"
for output, names in ((full, sorted(files)), (upgrade, changes)):
    with ZipFile(output, "w", compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name in names:
            archive.write(app / name, name)

full_files, overlay = inspect_archive(full), inspect_archive(upgrade)
assert set(overlay) == set(changes) and previous | overlay == full_files
assert full_files == {name: digest(app / name) for name in files}
deliverables = [full, upgrade]
for name in changes:
    if name.endswith("_V50231.md") or name in (migration, "supabase/preflight_v50231.sql",
                                                "supabase/verify_v50231.sql"):
        output = destination / Path(name).name
        copyfile(app / name, output)
        deliverables.append(output)
(destination / "SHA256SUMS.txt").write_text(
    "".join(f"{digest(path)}  {path.name}\n" for path in sorted(deliverables)), encoding="utf-8")
print(f"PASS {len(files)} FULL files, {len(changes)} UPGRADE files, exact overlay and SHA-256.")
