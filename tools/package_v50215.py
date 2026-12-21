"""Build and verify the V5.02.15 FULL and UPGRADE archives."""
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / 'releases-v50215-phase01'
BASELINE = ROOT.parent / 'releases-v50214-phase02' / 'KeySuite_V5.02.14_FULL.zip'
BASELINE_SHA = 'ffa1756375f0df9bd6b5028f1fabedc1a360f1509fef1da52d35c9c9eda54b77'
MANIFEST = 'MODIFIED_FILES_V50215.txt'
SKIP = {'.git', '.DS_Store', '__pycache__', 'node_modules'}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory(zip_path):
    with ZipFile(zip_path) as archive:
        names = [name for name in archive.namelist() if not name.endswith('/')]
        assert len(names) == len(set(names)), f'Duplicate ZIP entries in {zip_path.name}'
        assert archive.testzip() is None, f'CRC failure in {zip_path.name}'
        return {name: digest(archive.read(name)) for name in names}


assert digest(BASELINE.read_bytes()) == BASELINE_SHA, 'Wrong V5.02.14 baseline archive'
original = inventory(BASELINE)
files = {
    file.relative_to(ROOT).as_posix(): file
    for file in ROOT.rglob('*')
    if file.is_file() and not SKIP.intersection(file.relative_to(ROOT).parts)
}
assert original.keys() <= files.keys(), sorted(original.keys() - files.keys())
changed = {name for name, file in files.items() if original.get(name) != digest(file.read_bytes())}
changed.add(MANIFEST)
files[MANIFEST] = ROOT / MANIFEST
files[MANIFEST].write_text(
    f'KeySuite V5.02.15 Phase 01 upgrade inventory\n'
    f'V5.02.14 Phase 02 Option A FULL baseline SHA-256: {BASELINE_SHA}\n\n'
    + ''.join(f'{"Updated" if name in original else "Added"}  {name}\n' for name in sorted(changed)),
    encoding='utf-8',
)
stock = 'supabase/migrations/20261219064253_v50212_stock_codes.sql'
bsi = 'supabase/migrations/20261220190000_v50214_bsi_option_a.sql'
assert stock in original and bsi in original and not {stock,bsi}.intersection(changed)
OUTPUT.mkdir(exist_ok=True)
targets = {}
for kind, names in [('FULL', files.keys()), ('UPGRADE', changed)]:
    target = OUTPUT / f'KeySuite_V5.02.15_{kind}.zip'
    with ZipFile(target, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
        for name in sorted(names):
            archive.write(files[name], name)
    targets[kind] = target

full = inventory(targets['FULL'])
upgrade = inventory(targets['UPGRADE'])
assert {**original, **upgrade} == full
assert changed == upgrade.keys()
assert full == {name: digest(file.read_bytes()) for name, file in files.items()}
checksums = ''.join(f'{digest(target.read_bytes())}  {target.name}\n' for target in targets.values())
(OUTPUT / 'SHA256SUMS_V50215.txt').write_text(checksums,encoding='utf-8')
for name in [MANIFEST,'KeySuite_V5.02.15_ACCEPTANCE.md','KeySuite_V5.02.15_CHANGELOG.md',
             'README_UPGRADE_V50215.md','MIGRATION_ROLLBACK_V50215.md']:
    (OUTPUT / name).write_bytes(files[name].read_bytes())

print(f'FULL: {len(full)} files. UPGRADE: {len(upgrade)} files. ZIP integrity and exact overlay passed.')
print(checksums,end='')
