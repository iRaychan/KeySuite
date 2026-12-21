"""Build and verify the complete release and its exact overlay."""

import hashlib
from pathlib import Path
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / 'releases-v50215-phase003-stock'
BASELINE = 'ff882d12de774728f094503c783bb123d75e1547'
MANIFEST = 'MODIFIED_FILES_V50216.txt'
DOCS = {MANIFEST, 'README_UPGRADE_V50216.md', 'CHANGELOG_V50216.md', 'VERIFY_V50216.md'}
MIGRATION = 'supabase/migrations/20261221230000_v50215_bhi_bsi_pump_stock_identity.sql'
OPTIONAL_SQL = 'supabase/optional/20261221223000_v50215_nonserialised_stock_out_void.sql'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory(zipped):
    with ZipFile(zipped) as archive:
        names = archive.namelist()
        assert len(names) == len(set(names)) and archive.testzip() is None
        return {name: digest(archive.read(name)) for name in names}


def main(baseline):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(baseline), *args])

    assert git('rev-parse', 'HEAD').decode().strip() == BASELINE
    assert not git('status', '--porcelain')
    baseline_names = set(git('ls-tree', '-r', '--name-only', '-z', 'HEAD').decode().strip('\0').split('\0'))
    baseline_hashes = {name: digest((baseline / name).read_bytes()) for name in baseline_names}
    manifest = (ROOT / MANIFEST).read_text().splitlines()
    overlay = {line.split(maxsplit=1)[1] for line in manifest if line.startswith(('Added ', 'Updated '))}
    assert {name for name in overlay if name.startswith('supabase/')} == {MIGRATION, OPTIONAL_SQL}
    full_names = baseline_names | overlay
    assert {name for name in full_names if digest((ROOT / name).read_bytes()) != baseline_hashes.get(name)} == overlay
    OUTPUT.mkdir(exist_ok=True)
    targets = {}
    for kind, names in [('FULL', full_names), ('UPGRADE', overlay)]:
        target = OUTPUT / f'KeySuite_V5.02.17_{kind}.zip'
        with ZipFile(target, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(names):
                archive.write(ROOT / name, name)
        targets[kind] = target
    full, upgrade = (inventory(targets[kind]) for kind in ('FULL', 'UPGRADE'))
    assert set(upgrade) == overlay
    assert full == {**baseline_hashes, **upgrade}
    for name in DOCS | {MIGRATION}:
        (OUTPUT / Path(name).name).write_bytes((ROOT / name).read_bytes())
    checksums = ''.join(f'{digest(file.read_bytes())}  {file.name}\n' for file in targets.values())
    (OUTPUT / 'SHA256SUMS.txt').write_text(checksums)
    print(f'CRC and exact overlay verified: FULL {len(full)} files, UPGRADE {len(upgrade)} files.')
    print(checksums, end='')


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve())
