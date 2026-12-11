"""Verify and package the continued Phase 004 candidate against the exact supplied V5.01.17 FULL."""
from pathlib import Path
import hashlib
import json
import shutil
import zipfile

root = Path(__file__).resolve().parents[1]
out = root.parent/'releases-v50118'
base = Path.home()/'Desktop/KeySuite_V5.01.17_FULL.zip'
out.mkdir(exist_ok=True)
sha = lambda content: hashlib.sha256(content).hexdigest()
assert sha(base.read_bytes()) == '480d4f6756abc8e6bc97e00e4a8aaa47d5430fe64dd9da409ef290db21e11bea'
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    names = [p for p in z.namelist() if not p.endswith('/')]
    assert len(names) == len(set(names))
    baseline = {p: sha(z.read(p)) for p in names}

migration = 'supabase/migrations/20261211113000_v50118_stock_workflows.sql'
report_files = ['KeySuite_V5.01.18_RELEASE_NOTES.md','KeySuite_V5.01.18_ROOT_CAUSE_REPORT.md',
                'KeySuite_V5.01.18_TEST_REPORT.md','V50118_MIGRATION_README.md','UPGRADE_V50118.md']
migration_files = [migration,'VERIFY_V50118.sql','ROLLBACK_V50118.sql','V50118_MIGRATION_README.md']
manifest_name = 'CHANGED_FILES_V50118.md'
runtime = ['RELEASE.json','VERSION.txt','release-version.js','manifest.json','index.html','sw.js',
           'keystock-v100.js','keystock-v100.css','product.js','selector-es/index.html','es-configuration-order.js']
tests = ['tests/v50116-commercial-browser.cjs','tests/v50116-pdf.cjs','tests/v50118-browser-fixture.cjs',
         'tests/v50118-browser-check.js','tests/v50118-db.cjs','tests/v50118-brand-calculation.cjs','tests/v50118-fuel-calculation.cjs']
allowed = set(runtime + tests + report_files + migration_files + [manifest_name,'tools/package_v50118.py'])
def files_and_hashes():
    files = {p.relative_to(root).as_posix(): p for p in root.rglob('*') if p.is_file()}
    return files, {p: sha(f.read_bytes()) for p, f in files.items()}
files, current = files_and_hashes()
assert not set(baseline)-set(current), 'baseline files lost'
changed = sorted(p for p in current if current[p] != baseline.get(p) and p != manifest_name)
assert set(changed) == allowed - {manifest_name}, ('unexpected/missing path(s)', set(changed) ^ (allowed-{manifest_name}))
descriptions = {
    'keystock-v100.js':'KeyStock workflows, shared dispatch context, calendar/display, grouping and receiving.',
    'keystock-v100.css':'Scoped semantic colors, row sizing, history columns, date editor and shared fields.',
    'es-configuration-order.js':'Shared canonical ES option order and material/seal adapter.',
    'selector-es/index.html':'Load ordering adapter; synchronize programmatic material and seal changes.',
    'product.js':'ES Product dropdown adapter; no curve or price data changes.',
    'index.html':'Load shared ES adapter; versioned asset references.',
    'sw.js':'Cache revision and shared helper dependency.',
    migration:'Append-only historical linking, guarded restores, per-row receipts, optional reservation PO.',
    'VERIFY_V50118.sql':'Read-only reconciliation and RLS checks.',
    'ROLLBACK_V50118.sql':'Guarded prior API rollback before use; retain additive schema/history.',
    'tests/v50116-commercial-browser.cjs':'Update legacy UI interaction assertions for approved new reservation/date form.',
    'tests/v50116-pdf.cjs':'Add scoped history/old date assertions and avoid fixture row leakage.',
    'tests/v50118-browser-fixture.cjs':'Synthetic loopback fixture and browser report logger.',
    'tests/v50118-browser-check.js':'All Phase 004 and add-on assertions against actual markup and JS.',
    'tests/v50118-db.cjs':'Actual isolated migration, transaction, integrity, permission, and rollback checks.',
    'tests/v50118-brand-calculation.cjs':'Targeted current protected commercial/brand calculation fixture.',
    'tests/v50118-fuel-calculation.cjs':'Targeted current shared/non-shared fuel calculation fixture.',
    'tools/package_v50118.py':'Exact baseline overlay, CRC and SHA verification.'
}
lines = ['# Changed files — V5.01.18 Phase 004',
         '', 'Compared to the exact user-supplied V5.01.17 FULL. No original file was removed.',
         '', '| Path | Change | Purpose |', '|---|---|---|']
for p in sorted(set(changed)|{manifest_name}):
    lines.append(f"| `{p}` | {'Modified' if p in baseline else 'Added'} | {descriptions.get(p,'Release metadata/version' if p in runtime else 'Verification, release or upgrade documentation')} |")
lines += ['', '## File SHA-256 (all changed paths except this self-referential manifest)', '', '```text']
lines += [f'{current[p]}  {p}' for p in changed]
lines += ['```', '', 'All other baseline files (including catalogue, pricing, hydraulic datasets, quotation templates and non-ES selector sources) are byte-identical.']
(root/manifest_name).write_text('\n'.join(lines)+'\n')
files, current = files_and_hashes()
changed = sorted(p for p in current if current[p] != baseline.get(p))
assert set(changed)==allowed
assert all(current[p]==baseline[p] for p in baseline if p not in allowed)
assert json.loads((root/'RELEASE.json').read_text())['new_database_migrations']==[migration]
assert (root/'VERSION.txt').read_text().strip()=='5.01.18'
assert migration.split('/')[2] > '20261211103000_v50117_spares_and_batch_numbers.sql'

def archive(target, paths):
    tmp = target.with_suffix('.tmp')
    with zipfile.ZipFile(tmp,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6,allowZip64=True) as z:
        for p in sorted(paths): z.write(files[p],p)
    tmp.replace(target)

full=out/'KeySuite_V5.01.18_FULL.zip'
up=out/'KeySuite_V5.01.18_UPGRADE.zip'
mig=out/'KeySuite_V5.01.18_SUPABASE_MIGRATION.zip'
archive(full,current)
archive(up,changed)
archive(mig,migration_files)
def zip_manifest(path):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        return {p: sha(z.read(p)) for p in z.namelist()}
fm,um,mm = map(zip_manifest,[full,up,mig])
assert fm==current
assert um=={p: current[p] for p in changed}
assert {**baseline,**um}==fm
assert mm=={p:current[p] for p in migration_files}
for p in report_files + [manifest_name,'ROLLBACK_V50118.sql','VERIFY_V50118.sql',migration]:
    shutil.copy2(root/p,out/Path(p).name)
# Final valid native reports, keep complete attempt logs separately.
rows=[json.loads(line) for line in (out/'NATIVE_BROWSER_TEST_LOG.jsonl').read_text().splitlines()]
selected={}
for r in rows:
    if len(r['results'])==11 and all(x['pass'] for x in r['results']) and not r['errors']:
        key=('chrome' if 'HeadlessChrome' in r['ua'] else 'safari',*r['viewport'])
        selected[key]=r
assert len(selected)==4, selected.keys()
(out/'FINAL_BROWSER_RESULTS.json').write_text(json.dumps(list(selected.values()),indent=2)+'\n')
assert 'PASS read-only reconciliation' in (out/'qa/DB_TEST_FINAL.log').read_text()
assert 'PASS historical sealed quotation listing' in (out/'qa/PDF_FINAL.log').read_text()
evidence=out/'KeySuite_V5.01.18_QA_EVIDENCE.zip'
with zipfile.ZipFile(evidence,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p in [out/'NATIVE_BROWSER_TEST_LOG.jsonl',out/'FINAL_BROWSER_RESULTS.json',*sorted((out/'qa').glob('*'))]:
        if p.is_file(): z.write(p,p.relative_to(out).as_posix())
with zipfile.ZipFile(evidence) as z: assert z.testzip() is None
reports=[out/f for f in report_files+[manifest_name]]
lines=[
 'KeySuite V5.01.18 — Phase 004 continued corrective release candidate',
 'PASS exact user-supplied baseline SHA-256 and ZIP CRC',
 f'Baseline files: {len(baseline)}; FULL files: {len(fm)}; UPGRADE changed/new files: {len(um)}; migration files: {len(mm)}',
 'PASS all ZIPs readable, CRC integrity and no duplicate entries',
 'PASS baseline + UPGRADE overlay equals FULL for every path and SHA-256',
 f'PASS {len(set(baseline)-allowed)} protected existing paths byte-identical (catalogue, pricing, hydraulic datasets, quotation templates, other modules)',
 'PASS zero baseline paths removed; migration version follows V5.01.17; metadata 5.01.18;',
 'PASS final native browser logs, isolated DB logs and quotation-history/PDF logs present',
 'NOT TESTED: Windows Chrome/Edge, live production/staging acceptance',
 'No production migration, deployment, GitHub push, catalogue reset, or production mutation performed.',
 '', 'SHA-256 and sizes:'
]
for p in [full,up,mig,evidence,*reports]:
    lines.append(f'{sha(p.read_bytes())}  {p.name}  ({p.stat().st_size:,} bytes)')
    if p.suffix=='.zip':(out/(p.name+'.sha256')).write_text(f'{sha(p.read_bytes())}  {p.name}\n')
lines += ['', 'Complete overlay manifest:'] + [f'{current[p]}  {p}' for p in changed]
(out/'PACKAGE_VERIFICATION.txt').write_text('\n'.join(lines)+'\n')
print('\n'.join(lines[:21]))
