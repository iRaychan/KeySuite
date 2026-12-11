from pathlib import Path
import zipfile, hashlib, json

root=Path(__file__).resolve().parents[1]
out=root.parent/'releases-v50119'
base=root.parent/'releases-v50118/KeySuite_V5.01.18_FULL.zip'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(base.read_bytes())=='f6d9fff5826a8d52938af27ceed0ed228c330a83642035486cf09fd4434b72d4'
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    before={n:sha(z.read(n)) for n in z.namelist() if not n.endswith('/')}
allowed={'keystock-v100.js','keystock-v100.css','index.html','sw.js','manifest.json','release-version.js','VERSION.txt','RELEASE.json','tests/v50119-browser-fixture.cjs','tests/v50119-browser-check.js','tools/package_v50119.py','KeySuite_V5.01.19_RELEASE_NOTES.md','KeySuite_V5.01.19_TEST_REPORT.md','CHANGED_FILES_V50119.md'}
files={str(p.relative_to(root)):p for p in root.rglob('*') if p.is_file()}
manifest='CHANGED_FILES_V50119.md'
changed={n for n,p in files.items() if before.get(n)!=sha(p.read_bytes())}
assert set(before)<=set(files),'baseline files removed'
assert changed<=allowed,sorted(changed-allowed)
changed.add(manifest)
(root/manifest).write_text('# V5.01.19 changed files\n\nExact V5.01.18 baseline. No database, catalogue, pricing, hydraulic or PDF source files changed.\n\n'+''.join(f'- `{n}` — {"modified" if n in before else "new"}\n' for n in sorted(changed)))
files[manifest]=root/manifest
full=out/'KeySuite_V5.01.19_FULL.zip'; upgrade=out/'KeySuite_V5.01.19_UPGRADE.zip'
for target,names in [(full,sorted(files)),(upgrade,sorted(changed))]:
    with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
        for n in names:z.write(files[n],n)
    with zipfile.ZipFile(target) as z:assert z.testzip() is None
    (out/(target.name+'.sha256')).write_text(sha(target.read_bytes())+'  '+target.name+'\n')
with zipfile.ZipFile(full) as f,zipfile.ZipFile(upgrade) as u:
    overlay={**before,**{n:sha(u.read(n)) for n in u.namelist()}}
    assert overlay=={n:sha(f.read(n)) for n in f.namelist()}
for n in ['KeySuite_V5.01.19_RELEASE_NOTES.md','KeySuite_V5.01.19_TEST_REPORT.md',manifest]:
    (out/n).write_bytes((root/n).read_bytes())
print(f'FULL {len(files)} paths; UPGRADE {len(changed)} paths; {len(before)-len(changed&set(before))} protected baseline files unchanged; overlay identical.')
