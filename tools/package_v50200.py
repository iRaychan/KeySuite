"""Build and verify the V5.02.00 review archives from the supplied V5.01.19 baseline."""
from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED
import shutil
import sys

root = Path(__file__).resolve().parents[1]
baseline = Path(sys.argv[1])
release = root.parent / 'releases-v50200'
release.mkdir(exist_ok=True)
expected_hash = 'f0e55218883d3c3bb53bc864869c84fdca19eeea45fd941460fa6ee61b9a42ef'
assert sha256(baseline.read_bytes()).hexdigest() == expected_hash
digest = lambda data: sha256(data).hexdigest()
with ZipFile(baseline) as archive:
    assert archive.testzip() is None
    before = {name: digest(archive.read(name)) for name in archive.namelist()
              if not name.endswith('/')}

manifest = 'CHANGED_FILES_V50200.md'
files = {file.relative_to(root).as_posix(): file for file in root.rglob('*')
         if file.is_file() and '__pycache__' not in file.parts}
assert before.keys() <= files.keys(), sorted(before.keys() - files.keys())
changed = {name for name, file in files.items() if before.get(name) != digest(file.read_bytes())}
changed.add(manifest)
files[manifest] = root / manifest
files[manifest].write_text('# V5.02.00 changed files\n\nBaseline archive SHA-256 `' + expected_hash
                          + '`.\n\n' + ''.join(f'- `{name}`\n' for name in sorted(changed)))

reports = ['KeySuite_V5.02.00_RELEASE_NOTES.md','KeySuite_V5.02.00_ACCEPTANCE.md',
           'MIGRATION_ROLLBACK_V50200.md','VERIFY_V50200.sql','KeySuite_V5.02.00_SPECIFICATION.md',manifest]
migration_names = ['supabase/migrations/20261212091022_v50120_catalogue_order.sql',
                   'supabase/migrations/20261214100000_v50200_es_catalogue.sql']
checksums = []
for suffix, entries in [('FULL', files),('UPGRADE', changed),
                        ('SUPABASE', migration_names + reports[2:4])]:
    target = release / f'KeySuite_V5.02.00_{suffix}.zip'
    with ZipFile(target, 'w', ZIP_DEFLATED, compresslevel=6) as archive:
        for name in sorted(entries):
            archive.write(files[name], name)
    with ZipFile(target) as archive:
        assert archive.testzip() is None
    line = f'{digest(target.read_bytes())}  {target.name}\n'
    (release / (target.name+'.sha256')).write_text(line)
    checksums.append(line)
with ZipFile(release/'KeySuite_V5.02.00_FULL.zip') as full, \
        ZipFile(release/'KeySuite_V5.02.00_UPGRADE.zip') as upgrade:
    overlay = {**before, **{name: digest(upgrade.read(name)) for name in upgrade.namelist()}}
    assert overlay == {name: digest(full.read(name)) for name in full.namelist()}
for name in reports:
    shutil.copyfile(root/name, release/name)
(release/'SHA256SUMS_V50200.txt').write_text(''.join(checksums))
print(f'FULL {len(files)} files, UPGRADE {len(changed)} files, {len(before.keys()-changed)} preserved baseline files. Verified archive integrity and exact overlay.')
