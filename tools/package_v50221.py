"""Build both release ZIPs and verify that the upgrade reproduces the full tree."""

from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT.parent / 'releases-v50221'
BASELINE = ROOT.parent / 'releases-v50220/KeySuite_V5.02.20_FULL.zip'
BASELINE_HASH = 'b484dd244fa7002bd3118073f2704d74a0eaf6e419143cafee668926a1fc69ef'
MANIFEST = 'MODIFIED_FILES_V50221.md'
DOCS = [MANIFEST, 'CHANGELOG_V50221.md', 'ACCEPTANCE_V50221.md', 'README_UPGRADE_V50221.md',
        'supabase/migrations/20261222225820_v50221_gws_bfia_catalogue.sql',
        'supabase/rollback_v50221_before_use.sql']
EXCLUDE = {'.DS_Store', '__pycache__', 'node_modules', '.git', '_site', '_pages-report', '.temp'}


def digest(data):
    return sha256(data).hexdigest()


def inventory(path):
    with ZipFile(path) as archive:
        names = archive.namelist()
        assert len(names) == len(set(names)) and archive.testzip() is None
        return {name: digest(archive.read(name)) for name in names}


def main():
    assert digest(BASELINE.read_bytes()) == BASELINE_HASH
    baseline = inventory(BASELINE)
    names = {file.relative_to(ROOT).as_posix() for file in ROOT.rglob('*')
             if file.is_file() and not EXCLUDE.intersection(file.relative_to(ROOT).parts)}
    names.add(MANIFEST)
    assert set(baseline) <= names, 'Upgrade cannot remove baseline files'
    changes = {name for name in names - {MANIFEST}
               if digest((ROOT / name).read_bytes()) != baseline.get(name)}
    changes.add(MANIFEST)
    (ROOT / MANIFEST).write_text(
        'KeySuite V5.02.21 changes against the authoritative V5.02.20 FULL ZIP.\n\n' +
        ''.join(f'{"Updated" if name in baseline else "Added"} {name}\n' for name in sorted(changes))
    )
    RELEASE.mkdir(exist_ok=True)
    artifacts = []
    for kind, members in [('FULL', names), ('UPGRADE', changes)]:
        path = RELEASE / f'KeySuite_V5.02.21_{kind}.zip'
        with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(members):
                archive.write(ROOT / name, name)
        artifacts.append(path)
    full, upgrade = map(inventory, artifacts)
    assert full == {**baseline, **upgrade} and set(upgrade) == changes
    assert {name for name in changes if name.startswith('supabase/')} == set(DOCS[-2:])
    limit = 30 * 1024 * 1024
    for archive in artifacts[:]:
        if archive.stat().st_size <= limit:
            continue
        joined = sha256()
        with archive.open('rb') as stream:
            for index, data in enumerate(iter(lambda: stream.read(limit), b''), 1):
                part = archive.with_name(f'{archive.name}.part{index:02d}')
                part.write_bytes(data)
                artifacts.append(part)
                joined.update(part.read_bytes())
        assert joined.hexdigest() == digest(archive.read_bytes())
    for name in DOCS:
        path = RELEASE / Path(name).name
        copyfile(ROOT / name, path)
        artifacts.append(path)
    (RELEASE / 'SHA256SUMS.txt').write_text(
        ''.join(f'{digest(path.read_bytes())}  {path.name}\n' for path in artifacts)
    )
    print(f'Upgrade reproduces all {len(full)} full-release files using {len(upgrade)} overlay files.')


if __name__ == '__main__':
    main()
