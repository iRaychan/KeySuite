"""Build both release ZIPs and verify that the upgrade reproduces the full tree."""

from hashlib import sha256
from pathlib import Path
from shutil import copyfile
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
RELEASE = ROOT.parent / 'releases-v50220'
BASELINE = ROOT.parent / 'releases-v50219/KeySuite_V5.02.19_FULL.zip'
BASELINE_HASH = '89e77d255b530bf601a2ab4ce2a1e4fb1c2d473f9bb414a11239dfa7a9c12b0e'
MANIFEST = 'MODIFIED_FILES_V50220.txt'
DOCS = [MANIFEST, 'KeySuite_V5.02.20_CHANGELOG.md', 'KeySuite_V5.02.20_ACCEPTANCE.md',
        'README_UPGRADE_V50220.md']
EXCLUDE = {'.DS_Store', '__pycache__', 'node_modules', '.git', '_site', '_pages-report'}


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
        'KeySuite V5.02.20 changes against the authoritative V5.02.19 FULL ZIP.\n\n' +
        ''.join(f'{"Updated" if name in baseline else "Added"} {name}\n' for name in sorted(changes))
    )
    RELEASE.mkdir(exist_ok=True)
    artifacts = []
    for kind, members in [('FULL', names), ('UPGRADE', changes)]:
        path = RELEASE / f'KeySuite_V5.02.20_{kind}.zip'
        with ZipFile(path, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(members):
                archive.write(ROOT / name, name)
        artifacts.append(path)
    full, upgrade = map(inventory, artifacts)
    assert full == {**baseline, **upgrade} and set(upgrade) == changes
    assert not any(name.startswith('supabase/') for name in changes)
    for name in DOCS:
        path = RELEASE / name
        copyfile(ROOT / name, path)
        artifacts.append(path)
    (RELEASE / 'SHA256SUMS.txt').write_text(
        ''.join(f'{digest(path.read_bytes())}  {path.name}\n' for path in artifacts)
    )
    print(f'Upgrade reproduces all {len(full)} full-release files using {len(upgrade)} overlay files.')


if __name__ == '__main__':
    main()
