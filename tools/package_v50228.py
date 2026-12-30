"""Build and verify the V5.02.28 full archive and exact V5.02.27 overlay."""
from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile
import sys

app = Path(__file__).resolve().parents[1]
workspace = app.parent
dest = workspace / 'releases-v50228'
base = workspace / 'releases-v50227/KeySuite_V5.02.27_FULL.zip'
baseline_sha = 'bd5fc0365af1206884be7e71739bc1d1dd1269171850d564fb378dc85d096a89'
inventory = 'MODIFIED_FILES_V50228.md'
verification = 'PACKAGE_VERIFICATION_V50228.md'


def digest(path):
    with path.open('rb') as stream:
        checksum = sha256()
        for chunk in iter(lambda: stream.read(1024 * 1024), b''):
            checksum.update(chunk)
        return checksum.hexdigest()


def index(path):
    with ZipFile(path) as archive:
        assert archive.testzip() is None, path
        names = [info.filename for info in archive.infolist() if not info.is_dir()]
        assert len(names) == len(set(names)), path
        return {name: sha256(archive.read(name)).hexdigest() for name in names}


assert digest(base) == baseline_sha, 'Incorrect baseline archive'
base_index = index(base)
files = {p.relative_to(app).as_posix() for p in app.rglob('*') if p.is_file()
         and not set(p.relative_to(app).parts) & {'.git', 'node_modules', '_site', '_pages-report', '__pycache__', '.DS_Store'}}
files |= {inventory, verification}
assert not base_index.keys() - files, 'The upgrade may only add or replace files'
changes = sorted(name for name in files if name in {inventory, verification}
                 or name not in base_index or digest(app / name) != base_index[name])
(app / inventory).write_text(
    '# V5.02.28 modified file inventory\n\n'
    'Additions and replacements over the exact V5.02.27 FULL archive. No paths are deleted.\n\n'
    + ''.join(f'- `{name}`\n' for name in changes), encoding='utf-8')
(app / verification).write_text(
    '# V5.02.28 packaging verification\n\n'
    f'Baseline SHA-256 `{baseline_sha}`.\n\n'
    f'The FULL has {len(files)} files. UPGRADE has {len(changes)} paths. '
    'CRC, path uniqueness and SHA-256 overlay comparison passed. Applying UPGRADE to the '
    'verified V5.02.27 FULL reproduces every V5.02.28 FULL file.\n', encoding='utf-8')
dest.mkdir(exist_ok=True)
full = dest / 'KeySuite_V5.02.28_FULL.zip'
upgrade = dest / 'KeySuite_V5.02.28_UPGRADE.zip'
for output, paths in ((full, sorted(files)), (upgrade, changes)):
    with ZipFile(output, 'w', compression=ZIP_DEFLATED, compresslevel=6) as archive:
        for name in paths:
            archive.write(app / name, name)

overlay = index(upgrade)
full_index = index(full)
assert overlay.keys() == set(changes) and base_index | overlay == full_index
assert full_index == {name: digest(app / name) for name in files}

deliverables = [full, upgrade]
for name in changes:
    if name.endswith('_V50228.md') or name.startswith('supabase/') and '_v50228' in name:
        output = dest / Path(name).name
        copyfile(app / name, output)
        deliverables.append(output)
if len(sys.argv) > 1:
    sample = Path(sys.argv[1])
    archive = dest / sample.name
    copyfile(sample, archive)
    assert index(sample) == index(archive)
    deliverables.append(archive)
(dest / 'SHA256SUMS.txt').write_text(
    ''.join(f'{digest(path)}  {path.name}\n' for path in sorted(deliverables)), encoding='utf-8')
print(f'PASS: both ZIPs and SHA-256 overlay, {len(changes)} changed paths over {len(files)} full files.')
