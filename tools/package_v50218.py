"""Package an isolated candidate and verify the byte-for-byte ZIP overlay."""

from hashlib import sha256
from pathlib import Path
import shutil
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parents[1]
BASELINE = ROOT.parent / 'releases-v50215-phase003-stock/KeySuite_V5.02.17_FULL.zip'
OUTPUT = ROOT.parent / 'releases-v50218-phase01'
BASELINE_DIGEST = 'a47d14755328a8ef0a11aa13f88144059901bc27f58d2adff5fe5976f78a4e69'
MANIFEST = 'MODIFIED_FILES_V50218.txt'
DOCS = [
    'KeySuite_V5.02.18_CHANGELOG.md',
    'KeySuite_V5.02.18_ACCEPTANCE.md',
    'README_UPGRADE_V50218.md',
    MANIFEST,
    'supabase/migrations/20261222090425_v50218_saved_quotation_cost.sql',
    'supabase/rollback_v50218_saved_quotation_cost.sql',
]
PART_LIMIT = 30 * 1024 * 1024


def inventory(file):
    with ZipFile(file) as archive:
        names = archive.namelist()
        assert len(names) == len(set(names)) and archive.testzip() is None
        return {name: sha256(archive.read(name)).hexdigest() for name in names}


def split(file):
    if file.stat().st_size <= PART_LIMIT:
        return []
    parts = []
    with file.open('rb') as archive:
        while data := archive.read(PART_LIMIT):
            part = file.with_name(f'{file.name}.part{len(parts)+1:02d}')
            part.write_bytes(data)
            parts.append(part)
    digest = sha256()
    for part in parts:
        assert part.stat().st_size <= PART_LIMIT
        digest.update(part.read_bytes())
    assert digest.hexdigest() == sha256(file.read_bytes()).hexdigest()
    return parts


def main():
    assert sha256(BASELINE.read_bytes()).hexdigest() == BASELINE_DIGEST
    baseline = inventory(BASELINE)
    names = {
        str(file.relative_to(ROOT))
        for file in ROOT.rglob('*')
        if file.is_file() and '.DS_Store' not in file.parts
        and '__pycache__' not in file.parts and 'node_modules' not in file.parts
    }
    assert set(baseline) <= names, 'This overlay cannot remove baseline files'
    changes = {name for name in names if sha256((ROOT / name).read_bytes()).hexdigest() != baseline.get(name)}
    changes.add(MANIFEST)
    listed = {
        line.split(maxsplit=1)[1] for line in (ROOT / MANIFEST).read_text().splitlines()
        if line.startswith(('Added ', 'Updated '))
    }
    assert changes == listed, ('Unlisted files', changes-listed, 'Unchanged or absent', listed-changes)
    OUTPUT.mkdir(exist_ok=True)
    files = []
    for kind, members in [('FULL', names), ('UPGRADE', changes)]:
        file = OUTPUT / f'KeySuite_V5.02.18_{kind}.zip'
        with ZipFile(file, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
            for name in sorted(members):
                archive.write(ROOT / name, name)
        files.append(file)
    full, upgrade = map(inventory, files)
    assert set(upgrade) == changes
    assert full == {**baseline, **upgrade}
    artifacts = [*files, *split(files[0]), *split(files[1])]
    for name in DOCS:
        path = OUTPUT / Path(name).name
        shutil.copyfile(ROOT / name, path)
        artifacts.append(path)
    checksums = ''.join(f'{sha256(file.read_bytes()).hexdigest()}  {file.name}\n' for file in artifacts)
    (OUTPUT / 'SHA256SUMS.txt').write_text(checksums)
    print(f'CRC and byte-level overlay verified for {len(full)} FULL files and {len(upgrade)} UPGRADE files.')
    for file in artifacts:
        print(f'{file.name}: {file.stat().st_size:,} bytes')


if __name__ == '__main__':
    main()
