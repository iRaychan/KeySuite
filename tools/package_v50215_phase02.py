"""Package the exact deployed Phase 01 checkout and the reviewed Phase 02 overlay."""

import hashlib
from pathlib import Path
import subprocess
import sys
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
BASELINE_COMMIT = '9f5fdc2d640043223be7a8ba5c75f5e9b47470f8'
OUTPUT = ROOT.parent / 'releases-v50215-phase02'
MANIFEST = 'MODIFIED_FILES_V50215_PHASE02.txt'
DOCS = {
    'KeySuite_V5.02.15_Phase02_ACCEPTANCE.md',
    'KeySuite_V5.02.15_Phase02_CHANGELOG.md',
    'MIGRATION_ROLLBACK_V50215_PHASE02.md',
    'README_UPGRADE_V50215_PHASE02.md',
}
SQL = {
    'supabase/migrations/20261221220000_v50215_independent_stock_out_void.sql',
    'supabase/rollback_v50215_independent_stock_out_void.sql',
}
OVERLAY = DOCS | SQL | {
    MANIFEST, 'RELEASE.json', 'index.html', 'sw.js', 'bsi-v50214.js', 'bhi-v50215.js',
    'phase01-stock.js', 'phase01-v50210.css', 'product-audit-v50036.js',
    'tests/verify-v50215-phase02-layout.cjs', 'tests/verify-stock-movement-void.cjs',
    'tools/package_v50215_phase02.py',
}


def disk_hash(file):
    digest = hashlib.sha256()
    with file.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.hexdigest()


def zip_inventory(file):
    with ZipFile(file) as archive:
        names = archive.namelist()
        assert len(set(names)) == len(names)
        assert archive.testzip() is None, f'CRC check failed for {file}'
        return {name: hashlib.sha256(archive.read(name)).hexdigest() for name in names}


def main(baseline):
    def git(*args):
        return subprocess.check_output(['git', '-C', str(baseline), *args])

    assert git('rev-parse', 'HEAD').decode().strip() == BASELINE_COMMIT
    assert not git('status', '--porcelain'), 'Baseline checkout must be clean'
    baseline_names = set(git('ls-tree', '-r', '--name-only', '-z', 'HEAD').decode().strip('\0').split('\0'))
    baseline_inventory = {name: disk_hash(baseline / name) for name in baseline_names}
    (ROOT / MANIFEST).write_text(
        'KeySuite V5.02.15 Phase 02 overlay\nPhase 01 baseline: ' + BASELINE_COMMIT + '\n\n'
        + ''.join(f'{"Updated" if name in baseline_names else "Added"}  {name}\n' for name in sorted(OVERLAY)),
        encoding='utf-8',
    )
    full_names = baseline_names | OVERLAY
    actual_changes = {name for name in full_names if disk_hash(ROOT / name) != baseline_inventory.get(name)}
    assert actual_changes == OVERLAY, f'Unexpected checkout changes: {actual_changes ^ OVERLAY}'
    assert sum(name.startswith('supabase/migrations/') for name in OVERLAY) == 1
    OUTPUT.mkdir(exist_ok=True)
    targets = {}
    for kind, names in [('FULL', full_names), ('UPGRADE', OVERLAY)]:
        target = OUTPUT / f'KeySuite_V5.02.15_Phase02_{kind}.zip'
        with ZipFile(target, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(names):
                archive.write(ROOT / name, name)
        targets[kind] = target
    full, upgrade = (zip_inventory(targets[kind]) for kind in ('FULL', 'UPGRADE'))
    assert full == {**baseline_inventory, **upgrade}, 'UPGRADE overlay does not reproduce FULL'
    assert set(upgrade) == OVERLAY
    for name in DOCS | SQL | {MANIFEST}:
        (OUTPUT / Path(name).name).write_bytes((ROOT / name).read_bytes())
    checksums = ''.join(f'{disk_hash(file)}  {file.name}\n' for file in targets.values())
    (OUTPUT / 'SHA256SUMS_V50215_PHASE02.txt').write_text(checksums, encoding='utf-8')
    print(f'FULL: {len(full)} files. UPGRADE: {len(upgrade)} files. CRC and exact Phase 01 overlay verified.')
    print(checksums, end='')


if __name__ == '__main__':
    main(Path(sys.argv[1]).resolve())
