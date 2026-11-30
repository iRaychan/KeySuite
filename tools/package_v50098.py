"""Package and verify the V5.00.98 release against the supplied V5.00.97 ZIP."""
import hashlib
import json
import sys
from pathlib import Path, PurePosixPath
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
BASELINE, OUTPUT = map(Path, sys.argv[1:])
UPGRADE_MANIFEST = 'UPGRADE_MANIFEST_V50098.json'


def sha(data):
    return hashlib.sha256(data).hexdigest()


def files(zip_file):
    return [item.filename for item in zip_file.infolist() if not item.is_dir()]


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with ZipFile(BASELINE) as base:
        assert base.testzip() is None
        baseline = {name: sha(base.read(name)) for name in files(base)}
    assert all(not PurePosixPath(name).is_absolute() and '..' not in PurePosixPath(name).parts for name in baseline)
    assert (ROOT / 'VERSION.txt').read_text().strip() == '5.00.98'
    current = {}
    for file in ROOT.rglob('*'):
        name = file.relative_to(ROOT).as_posix()
        if file.is_file() and name != UPGRADE_MANIFEST and not any(
            part in {'.DS_Store', '.git', '.temp', '_site', '_pages-report', 'node_modules', '__pycache__'}
            for part in file.relative_to(ROOT).parts
        ):
            current[name] = sha(file.read_bytes())
    assert set(baseline) <= set(current), set(baseline)-set(current)
    changed = sorted(name for name,digest in current.items() if baseline.get(name) != digest)
    manifest = {
        'version': '5.00.98',
        'baseline': '5.00.97 FULL',
        'baseline_sha256': sha(BASELINE.read_bytes()),
        'migration': next(name for name in changed if name.endswith('_v50098_b_bcp_catalogue.sql')),
        'removed_files': [],
        'files': [{'path': name,'change': 'modified' if name in baseline else 'new','sha256':current[name]} for name in changed],
    }
    manifest_bytes = (json.dumps(manifest,indent=2)+'\n').encode()
    paths = {}
    for kind, names in [('FULL',sorted(current)),('UPGRADE',changed)]:
        path = OUTPUT / f'KeySuite_V5.00.98_{kind}.zip'
        with ZipFile(path,'w',compression=ZIP_DEFLATED,compresslevel=6) as archive:
            for name in names:
                archive.write(ROOT / name,name)
            archive.writestr(UPGRADE_MANIFEST,manifest_bytes)
        with ZipFile(path) as archive:
            assert archive.testzip() is None
            assert set(files(archive)) == set(names)|{UPGRADE_MANIFEST}
            assert len(files(archive)) == len(names)+1
            assert all(sha(archive.read(name)) == current[name] for name in names)
            if kind == 'UPGRADE':
                assert {**baseline, **{name:sha(archive.read(name)) for name in names}} == current
        paths[kind] = path
        print(f'{path.name}: {len(names)+1} verified files, {path.stat().st_size:,} bytes')
    (OUTPUT / UPGRADE_MANIFEST).write_bytes(manifest_bytes)
    (OUTPUT / 'SHA256SUMS.txt').write_text(''.join(f'{sha(path.read_bytes())}  {path.name}\n' for path in paths.values()))


if __name__ == '__main__':
    main()
