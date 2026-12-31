"""Build the V5.02.29 full archive and verify the exact corrected V5.02.28 overlay."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

app = Path(__file__).resolve().parents[1]
destination = app.parent / 'releases-v50229'
baseline = app.parent / 'releases-v50228/KeySuite_V5.02.28_FULL.zip'
baseline_sha = '49864cb41d5f962da26a3554f6d3d16e3077a8a29f7b98aff551f875e9b3d627'
inventory = 'MODIFIED_FILES_V50229.md'
verification = 'PACKAGE_VERIFICATION_V50229.md'
migration = 'supabase/migrations/20261231210000_v50229_brand_mapping_bwd.sql'
label_migration = 'supabase/migrations/20261230233000_stock_valuation_export_model.sql'
fixed_search = ['stock-model-search-v50227.js', 'keystock-v100.js', 'stock-valuation-v50228.js']


def digest(path):
    checksum = sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(chunk)
    return checksum.hexdigest()


def inspect_archive(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None, path
        names = [info.filename for info in archive.infolist() if not info.is_dir()]
        assert len(names) == len(set(names)), path
        return {name: sha256(archive.read(name)).hexdigest() for name in names}


assert digest(baseline) == baseline_sha, 'Incorrect V5.02.28 FULL baseline'
previous = inspect_archive(baseline)
files = {p.relative_to(app).as_posix() for p in app.rglob('*') if p.is_file()
         and not set(p.relative_to(app).parts) & {'.git', 'node_modules', '_site', '__pycache__', '.DS_Store'}}
files.update((inventory, verification))
assert previous.keys() <= files, 'The UPGRADE overlay cannot remove baseline paths'
changes = sorted(name for name in files if name in (inventory, verification)
                 or name not in previous or digest(app / name) != previous[name])
assert migration in changes and label_migration not in changes
assert not set(fixed_search).intersection(changes)
(app / inventory).write_text(
    '# V5.02.29 modified file inventory\n\nPaths added or replaced over the corrected V5.02.28 FULL.\n\n'
    + ''.join(f'- `{name}`\n' for name in changes), encoding='utf-8')
(app / verification).write_text(
    '# V5.02.29 package verification\n\n'
    f'Corrected V5.02.28 FULL SHA-256: `{baseline_sha}`.\n\n'
    f'FULL contains {len(files)} files. UPGRADE contains {len(changes)} added or replaced paths. '
    'ZIP integrity, path uniqueness, per-file SHA-256 and exact overlay passed. The V5.02.28 '
    'export-label migration, Excel exporter and shared stock search matcher are byte-identical to the baseline.\n',
    encoding='utf-8')

destination.mkdir(exist_ok=True)
full = destination / 'KeySuite_V5.02.29_FULL.zip'
upgrade = destination / 'KeySuite_V5.02.29_UPGRADE.zip'
for output, names in ((full, sorted(files)), (upgrade, changes)):
    with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name in names:
            archive.write(app / name, name)

full_files, overlay = inspect_archive(full), inspect_archive(upgrade)
assert set(overlay) == set(changes) and previous | overlay == full_files
assert full_files == {name: digest(app / name) for name in files}
deliverables = [full, upgrade]
for name in changes:
    if name.endswith('_V50229.md') or name in (migration, 'supabase/preflight_v50229.sql', 'supabase/verify_v50229.sql'):
        output = destination / Path(name).name
        copyfile(app / name, output)
        deliverables.append(output)
(destination / 'SHA256SUMS.txt').write_text(
    ''.join(f'{digest(path)}  {path.name}\n' for path in sorted(deliverables)), encoding='utf-8')
print(f'PASS {len(files)} FULL paths and {len(changes)} UPGRADE paths. Exact byte-for-byte overlay and checksums verified.')
