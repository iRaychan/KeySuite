"""Package the Phase 002 candidate against the supplied exact baseline."""
from pathlib import Path
import zipfile, hashlib, shutil
root=Path(__file__).resolve().parents[1]
out=root.parent/'releases-v50116'
base=Path.home()/'Desktop/KeySuite_V5.01.15_FULL.zip'
full=out/'KeySuite_V5.01.16_FULL.zip'
up=out/'KeySuite_V5.01.16_UPGRADE.zip'
migration=out/'KeySuite_V5.01.16_SUPABASE_MIGRATION.zip'
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(base.read_bytes())=='2902d2c75372321261659e5aadb3d2db893cd5d26f68feaf26133dff4810b34a'
files={p.relative_to(root).as_posix():p for p in root.rglob('*') if p.is_file()}
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    baseline={p:sha(z.read(p)) for p in z.namelist() if not p.endswith('/')}
current={p:sha(file.read_bytes()) for p,file in files.items()}
assert not set(baseline)-set(current)
changed=sorted(p for p in current if baseline.get(p)!=current[p])
def archive(target,paths):
    temp=target.with_suffix('.tmp')
    with zipfile.ZipFile(temp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
        for p in sorted(paths):z.write(files[p],p)
    temp.replace(target)
migration_files=['supabase/migrations/20261211030000_v50116_position_cancellation.sql','VERIFY_V50116.sql','ROLLBACK_V50116.sql','V50116_MIGRATION_README.md']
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
reports=['KeySuite_V5.01.16_RELEASE_NOTES.md','KeySuite_V5.01.16_ROOT_CAUSE_REPORT.md','KeySuite_V5.01.16_TEST_REPORT.md','UPGRADE_V50116.md','V50116_MIGRATION_README.md']
required=['RELEASE.json','VERSION.txt','app.js','index.html','assembly.js','pricing.js','keystock-v100.js','sw.js','commercial-duty-v50116.js','phase002-v50116.css','selector-layout-v50116.css',*reports,*migration_files]
assert all(p in fm and p in um for p in required)
protected=['supabase/functions/shared-kv/kv-data.js','supabase/functions/shared-kv/kv-selector-core.js','selector-es/es-core.js','selector-es/es-data.js','selector-es/index.html','bgf-data-v50027.js','bgf-selector-v50026.js','engine.js','engine-catalogue.js','baseplate.js']
assert all(fm[p]==baseline[p] and p not in um for p in protected)
for f in reports+['ROLLBACK_V50116.sql','VERIFY_V50116.sql']:
    shutil.copy2(root/f,out/f)
lines=['KeySuite V5.01.16 — package verification (local corrective review candidate)',
       'PASS baseline SHA-256/CRC',f'Baseline file entries: {len(baseline)}',f'FULL file entries: {len(fm)}',f'UPGRADE file entries: {len(um)}',f'Migration file entries: {len(mm)}',
       'PASS all three ZIPs readable, CRC/integrity and no duplicated entries',
       'PASS exact baseline + upgrade overlay equals FULL, for each path and SHA-256',
       'PASS no files removed; required version metadata, app dependencies, migration, rollback and documentation present',
       'PASS protected engineering and ES selector hashes identical to V5.01.15',
       'No production deployment, migration, GitHub or production data changes performed.','','SHA-256 and size:']
for p in [full,up,migration,*[out/f for f in reports]]:
    lines.append(f"{sha(p.read_bytes())}  {p.name}  ({p.stat().st_size:,} bytes)")
    if p.suffix=='.zip':(out/(p.name+'.sha256')).write_text(f"{sha(p.read_bytes())}  {p.name}\n")
lines+=['','Complete changed-path manifest:']+[f'{current[p]}  {p}' for p in changed]
(out/'PACKAGE_VERIFICATION.txt').write_text('\n'.join(lines)+'\n')
print('\n'.join(lines[:18]))
