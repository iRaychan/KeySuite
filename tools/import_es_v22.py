from zipfile import ZipFile
from xml.etree import ElementTree as ET
from collections import Counter
from pathlib import Path
import hashlib
import json
import math
import re
import sys
def sheets(workbook):
    with ZipFile(workbook) as z:
        def read(path): return ET.fromstring(z.read('xl/'+path))
        ns={'m':'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
        rel={r.get('Id'):r.get('Target') for r in read('_rels/workbook.xml.rels')}
        ss=[''.join(t.text or '' for t in s.findall('.//m:t',ns)) for s in read('sharedStrings.xml')]
        for s in read('workbook.xml').find('m:sheets',ns):
            sheet=read(rel[s.get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id')])
            rows={}
            for row in sheet.findall('m:sheetData/m:row',ns):
                values={}
                for c in row:
                    v=c.findtext('m:v',None,ns)
                    if v is None: continue
                    value=ss[int(v)] if c.get('t')=='s' else v if c.get('t') in ('e','str') else float(v)
                    values[c.get('r').rstrip('0123456789')]=value
                if values: rows[int(row.get('r'))]=values
            yield s.get('name'),rows

DIMENSIONS = dict(zip('C D E F G H I J K L M N O'.split(), (
    'h1 h2 suction discharge a f a_plus_f weight_kg seal m1 n1 '
    'casing_pressure_bar shaft_mm').split()))


def import_data(workbook, baseline):
    tabs = dict(sheets(workbook))
    curve = tabs['Curve Data (261212)']
    dimension_rows = tabs['Dimension']
    dimensions = {row['B']: row for number, row in dimension_rows.items() if number > 3}
    torque = {row['Q']: row['R'] for number, row in dimension_rows.items() if number > 3 and 'Q' in row}
    assert dimension_rows[3]['Q'] == 'SS420 Shaft' and dimension_rows[3]['R'] == 'Max Torque NM'
    assert len(torque) == sum('Q' in row for number, row in dimension_rows.items() if number > 3)
    assert all(diameter > 0 and limit > 0 for diameter, limit in torque.items())
    keys = {label.strip(): column for column, label in curve[2].items()}
    previous_ids = {(p['model'], p['rpm']): p['id'] for p in baseline['pumps']}
    pumps = {}
    missing = []
    dimension_conflicts = {}
    approved_dimension_corrections = {}
    h_differences = {}
    numeric_dimensions = set(DIMENSIONS.values()) - {'suction', 'discharge', 'seal'}

    for number, row in curve.items():
        if not isinstance(row.get('HD'), float):
            continue
        model, rpm = row['B'], int(row['HD'])
        assert re.fullmatch(r'\d+-\d+[GH]?', model) and rpm in (2900, 1450)
        identity = model, rpm
        assert identity not in pumps
        dimension_model = model.removesuffix('H')
        dimension_row = dimensions.get(dimension_model, {})
        dims = {field: dimension_row[column] for column, field in DIMENSIONS.items()
                if column in dimension_row}
        if dims.get('shaft_mm') in torque:
            dims['max_torque_nm'] = torque[dims['shaft_mm']]
        absent = sorted((set(DIMENSIONS.values()) | {'max_torque_nm'}) - dims.keys())
        if absent:
            missing.append((model, rpm, absent))
        for field in numeric_dimensions & dims.keys():
            assert math.isfinite(dims[field]) and dims[field] > 0, (model, field, dims[field])
        if {'a', 'f', 'a_plus_f'} <= dims.keys() and not math.isclose(dims['a'] + dims['f'], dims['a_plus_f']):
            if dimension_model == '100-32G' and (dims['a'], dims['f'], dims['a_plus_f']) == (140, 526, 651):
                # Owner-approved correction to the identified V2.2 workbook entry.
                approved_dimension_corrections[dimension_model] = {'workbook_a_plus_f': 651, 'approved_a_plus_f': 666}
                dims['a_plus_f'] = 666
            else:
                dimension_conflicts[dimension_model] = {k: dims[k] for k in ('a', 'f', 'a_plus_f')}
        if model.endswith('H') and model in dimensions:
            differences = [field for col, field in DIMENSIONS.items()
                           if dimensions[model].get(col) != dimension_row.get(col)]
            if differences:
                h_differences[model] = differences
        samples = lambda prefix: [row[keys[f'{prefix} {n}']] for n in range(1, 21)]
        efficiency = {letter: samples(f'Imp {letter} - ') for letter in 'ABCDEFG'}
        assert all(math.isfinite(value) and 0 <= value <= 100
                   for series in efficiency.values() for value in series), f'Invalid efficiency at row {number}'
        flows, head, npsh = (samples(name) for name in ('Flow','Head','NPSH'))
        assert all(math.isfinite(value) and value >= 0 for series in (flows, head, npsh) for value in series), number
        assert flows == sorted(flows) and flows[-1] > 0, number
        assert len({round(y/x, 10) for x, y in zip(flows, efficiency['D']) if x > 0}) > 1, (
            number, 'Imp D efficiency is proportional to flow')
        impellers = [row[c] for c in 'CDEFGHI']
        assert impellers == sorted(impellers, reverse=True) and all(x > 0 for x in impellers), number
        assert math.isfinite(row['J']) and row['J'] > 0 and math.isfinite(row['K']) and row['K'] > 0, number
        pumps[identity] = {
            'id': previous_ids.get(identity, f'es-{model.lower()}-{rpm}'),
            'model': model, 'rpm': rpm, 'pole': 2 if rpm == 2900 else 4,
            'impellers': impellers,
            'multiplier': row['J'], 'flowMultiplier': row['K'],
            'flow_lps': flows, 'head_m': head,
            'npsh_m': npsh, 'efficiency': efficiency, 'dimensions': dims,
        }
    assert Counter(p['pole'] for p in pumps.values()) == {2: 38, 4: 42}
    assert previous_ids.keys() <= pumps.keys(), previous_ids.keys() - pumps.keys()
    data = dict(baseline, version='2.2.0', sourceWorkbook=workbook.name,
                modelCount=len(pumps), pumps=list(pumps.values()))
    return data, {'hydraulicRecords': len(pumps), 'uniqueModels': len({p['model'] for p in pumps.values()}),
                  'newRecords': sorted(pumps.keys() - previous_ids.keys()),
                  'workbookSha256': hashlib.sha256(workbook.read_bytes()).hexdigest(),
                  'missingDimensions': missing, 'dimensionConflicts': dimension_conflicts,
                  'approvedDimensionCorrections': approved_dimension_corrections,
                  'usesStandardHDimensionsDespiteOwnRowDifferences': h_differences,
                  'embeddedDrawingCell': tabs['Dimension Drawing (Png)'].get(3, {}).get('C')}


def update_baseplate_data(path, data):
    source = path.read_text()
    marker = 'g.KeySuiteMotorBaseplateDataV40205='
    start = source.index(marker) + len(marker)
    master, end = json.JSONDecoder().raw_decode(source[start:])
    keys = dict(zip(
        'h1 h2 suction discharge a f a_plus_f weight_kg seal m1 n1 casing_pressure_bar shaft_mm max_torque_nm'.split(),
        'h1 h2 suction discharge A F AF kg mechanicalSeal M1 N1 casingPressure shaft maxTorqueNm'.split(),
    ))
    by_model = {}
    for pump in data['pumps']:
        dims = {target: pump['dimensions'].get(field) for field, target in keys.items()}
        dims['ss420Shaft'] = dims['shaft'] if dims['maxTorqueNm'] is not None else None
        assert by_model.setdefault(pump['model'], dims) == dims, pump['model']
    master['generatedFrom']['es'] = data['sourceWorkbook']
    master['es']['dimensions'] = by_model
    prefix = re.sub(r'ES Imp V[\d.]+ workbooks', 'ES Imp V2.2 workbooks', source[:start])
    path.write_text(prefix + json.dumps(master, separators=(',', ':'), allow_nan=False) + source[start + end:])


if __name__ == '__main__':
    workbook, base, output, *baseplate_targets = map(Path, sys.argv[1:])
    source = base.read_text()
    start = source.index('return {') + len('return ')
    baseline, end = json.JSONDecoder().raw_decode(source[start:])
    data, report = import_data(workbook, baseline)
    output.write_text(source[:start] + json.dumps(data, separators=(',', ':'), allow_nan=False)
                      + source[start + end:])
    for target in baseplate_targets:
        update_baseplate_data(target, data)
    print(json.dumps(report, indent=2))
