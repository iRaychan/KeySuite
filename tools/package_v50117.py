"""Package the Phase 003 review candidate against the user's exact FULL input."""
from pathlib import Path
import zipfile, hashlib, shutil
root=Path(__file__).resolve().parents[1]
out=root.parent/'releases-v50117'
base=Path.home()/'Desktop/KeySuite_V5.01.16_FULL.zip'
full=out/'KeySuite_V5.01.17_FULL.zip'
up=out/'KeySuite_V5.01.17_UPGRADE.zip'
migration=out/'KeySuite_V5.01.17_SUPABASE_MIGRATION.zip'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(base.read_bytes())=='43b0ceb346a1889a54e1fd603eb84c0f81bcb0f715389516b33f7fa796a872c5'
files={p.relative_to(root).as_posix():p for p in root.rglob('*') if p.is_file()}
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    names=[p for p in z.namelist() if not p.endswith('/')]
    assert len(names)==len(set(names))
    baseline={p:sha(z.read(p)) for p in names}
current={p:sha(file.read_bytes()) for p,file in files.items()}
assert not set(baseline)-set(current)
changed=sorted(p for p in current if baseline.get(p)!=current[p])
def archive(target,paths):
    temp=target.with_suffix('.tmp')
    with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
        for p in sorted(paths):z.write(files[p],p)
    temp.replace(target)
migration_files=['supabase/migrations/20261211103000_v50117_spares_and_batch_numbers.sql','VERIFY_V50117.sql','ROLLBACK_V50117.sql','V50117_MIGRATION_README.md']
reports=['KeySuite_V5.01.17_RELEASE_NOTES.md','KeySuite_V5.01.17_ROOT_CAUSE_REPORT.md','KeySuite_V5.01.17_TEST_REPORT.md','UPGRADE_V50117.md','V50117_MIGRATION_README.md']
required=['RELEASE.json','VERSION.txt','release-version.js','manifest.json','index.html','auth.js','keystock-v100.js','keystock-v100.css','sw.js','v42872-selector-first-open.js','phase002-v50116.css','selector-layout-v50116.css',*reports,*migration_files]
assert all(p in current and p in changed for p in required)
protected=[p for p in baseline if p.startswith('supabase/functions/shared-') or ('/product.html' in p and p.startswith('selector'))]
protected+=['app.js','assembly.js','pricing.js','engine.js','engine-catalogue.js','baseplate.js','commercial-duty-v50116.js','selector-es/index.html','selector-es/es-core.js','selector-es/es-data.js','selector-iso/index.html','selector-bsw/index.html','bgf-data-v50027.js','bgf-selector-v50026.js']
assert all(current[p]==baseline[p] and p not in changed for p in protected)
archive(full,list(files));archive(up,changed);archive(migration,migration_files)
def manifest(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(set(z.namelist()))
        return {p:sha(z.read(p)) for p in z.namelist()}
fm=manifest(full);um=manifest(up);mm=manifest(migration)
assert fm==current and {**baseline,**um}==fm
assert um=={p:current[p] for p in changed}
assert mm=={p:current[p] for p in migration_files}
for p in reports+['ROLLBACK_V50117.sql','VERIFY_V50117.sql',migration_files[0]]:
    shutil.copy2(root/p,out/Path(p).name)
lines=['KeySuite V5.01.17 — Phase 003 package verification (local review candidate)',
       'PASS exact user-supplied baseline SHA-256/CRC',f'Baseline file entries: {len(baseline)}',f'FULL file entries: {len(fm)}',f'UPGRADE file entries: {len(um)}',f'Migration file entries: {len(mm)}',
       'PASS all three ZIPs readable, CRC/integrity and no duplicated entries',
       'PASS exact baseline + UPGRADE overlay equals FULL for every path and SHA-256',
       'PASS no baseline files removed; required version metadata, dependencies, migration, rollback and reports present',
       f'PASS protected engineering, Product template and commercial/pricing files ({len(set(protected))}) identical to V5.01.16',
       'No production migration, deployment, GitHub push or production data changes performed.','','SHA-256 and size:']
for p in [full,up,migration,*[out/f for f in reports]]:
    lines.append(f"{sha(p.read_bytes())}  {p.name}  ({p.stat().st_size:,} bytes)")
    if p.suffix=='.zip':(out/(p.name+'.sha256')).write_text(f"{sha(p.read_bytes())}  {p.name}\n")
lines+=['','Complete changed-path manifest:']+[f'{current[p]}  {p}' for p in changed]
(out/'PACKAGE_VERIFICATION.txt').write_text('\n'.join(lines)+'\n')
print('\n'.join(lines[:21]))
