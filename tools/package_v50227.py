"""Build and verify V5.02.27 distribution archives from the verified V5.02.26 FULL."""
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile
import hashlib

app = Path(__file__).resolve().parents[1]
workspace = app.parent
dest = workspace / 'releases-v50227'
base = workspace / 'releases-v50226/KeySuite_V5.02.26_FULL.zip'
baseline_sha = 'c15a8eca3ad7e64d825e7a4e99ebf9fc8e01ad76f879a3d48792abb65c089c83'


def digest(path):
    sha = hashlib.sha256()
    with path.open('rb') as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            sha.update(chunk)
    return sha.hexdigest()


def archive_index(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None, path
        names = [info.filename for info in archive.infolist() if not info.is_dir()]
        assert len(names) == len(set(names)), path
        return {name: hashlib.sha256(archive.read(name)).hexdigest() for name in names}


assert digest(base) == baseline_sha
baseline = archive_index(base)
inventory = 'MODIFIED_FILES_V50227.md'
verification = 'PACKAGE_VERIFICATION_V50227.md'
paths = {p.relative_to(app).as_posix() for p in app.rglob('*') if p.is_file()}
paths |= {inventory, verification}
assert not baseline.keys() - paths, 'Upgrade overlays must represent all baseline paths'
changed = sorted(name for name in paths if name in (inventory, verification)
                 or name not in baseline or digest(app / name) != baseline[name])
(app / inventory).write_text(
    '# V5.02.27 modified file inventory\n\n'
    'Exact additions and replacements over the V5.02.26 FULL archive. No paths are deleted.\n\n'
    + ''.join(f'- `{name}`\n' for name in changed), encoding='utf-8')
(app / verification).write_text(
    '# V5.02.27 package verification\n\n'
    f'V5.02.26 FULL baseline SHA-256: `{baseline_sha}`.\n\n'
    f'FULL contains {len(paths)} files. UPGRADE contains {len(changed)} added or replaced paths. '
    'ZIP CRC and uniqueness checks passed. The baseline overlaid with UPGRADE reproduces every '
    'FULL path and SHA-256 digest. The manifest records hashes for the ZIPs, SQL and standalone reports.\n',
    encoding='utf-8')
dest.mkdir(exist_ok=True)
full = dest / 'KeySuite_V5.02.27_FULL.zip'
upgrade = dest / 'KeySuite_V5.02.27_UPGRADE.zip'
for output, members in ((full, sorted(paths)), (upgrade, changed)):
    with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name in members:
            archive.write(app / name, name)

full_index = archive_index(full)
overlay = archive_index(upgrade)
assert overlay.keys() == set(changed)
assert full_index == baseline | overlay
assert full_index == {name: digest(app / name) for name in paths}
deliverables = [full, upgrade]
for name in changed:
    if name.endswith('V50227.md') or (name.startswith('supabase/') and 'v50227' in name):
        output = dest / Path(name).name
        copyfile(app / name, output)
        deliverables.append(output)
(dest / 'SHA256SUMS.txt').write_text(
    ''.join(f'{digest(path)}  {path.name}\n' for path in sorted(deliverables)), encoding='utf-8')
print(f'PASS ZIP CRC, unique members and exact SHA-256 overlay ({len(changed)} changes, {len(paths)} full files)')
