"""Build and compare both release archives against the authoritative baseline."""

from hashlib import sha256
from pathlib import Path
import shutil
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT.parent / 'releases-v50219'
BASELINE = ROOT.parent / 'releases-v50218-phase01' / 'KeySuite_V5.02.18_FULL.zip'
BASELINE_HASH = '88dd94acf3cc9862923891412061fa387c952290fdf0f20bdd552545a65dd1e1'
MANIFEST = 'MODIFIED_FILES_V50219.txt'
DOCS = [
    MANIFEST, 'KeySuite_V5.02.19_ACCEPTANCE.md', 'KeySuite_V5.02.19_PERFORMANCE.md',
    'KeySuite_V5.02.19_CHANGELOG.md', 'README_UPGRADE_V50219.md',
    'supabase/migrations/20261222121626_v50219_brh_catalogue.sql',
    'supabase/rollback_v50219_brh_before_use.sql',
]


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
    names = {
        str(file.relative_to(ROOT)) for file in ROOT.rglob('*') if file.is_file()
        and not {'.DS_Store', '__pycache__', 'node_modules', '.git', '_site', '_pages-report'}.intersection(file.parts)
    } | {MANIFEST}
    assert set(baseline) <= names, 'The overlay may not remove baseline files'
    changes = {name for name in names - {MANIFEST} if digest((ROOT / name).read_bytes()) != baseline.get(name)}
    changes.add(MANIFEST)
    (ROOT / MANIFEST).write_text(
        'KeySuite V5.02.19 changes against the authoritative V5.02.18 FULL ZIP.\n\n' +
        ''.join(f'{"Updated" if name in baseline else "Added"} {name}\n' for name in sorted(changes))
    )
    OUTPUT.mkdir(exist_ok=True)
    artifacts = []
    for kind, members in [('FULL', names), ('UPGRADE', changes)]:
        archive_path = OUTPUT / f'KeySuite_V5.02.19_{kind}.zip'
        with ZipFile(archive_path, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(members):
                archive.write(ROOT / name, name)
        artifacts.append(archive_path)
    full, upgrade = map(inventory, artifacts)
    assert set(upgrade) == changes and full == {**baseline, **upgrade}
    for name in DOCS:
        output = OUTPUT / Path(name).name
        shutil.copyfile(ROOT / name, output)
        artifacts.append(output)
    (OUTPUT / 'SHA256SUMS.txt').write_text(''.join(f'{digest(file.read_bytes())}  {file.name}\n' for file in artifacts))
    print(f'Overlay reproduced all {len(full)} files with {len(upgrade)} additions or replacements.')


if __name__ == '__main__':
    main()
