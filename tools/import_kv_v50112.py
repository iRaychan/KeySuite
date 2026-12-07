"""Append verified KV V1.6 catalogue data; preserve the baseline engineering data."""
import hashlib
import json
import re
import sys
from pathlib import Path

from openpyxl import load_workbook
from import_kv_v50031 import DATA, PRICE, ROOT, dimension_group, embedded_json

CURVE_FIELDS = (
    'flow', 'efficiency', 'npshr', 'head_per_stage',
    'efficiency_2', 'head_per_stage_2', 'efficiency_3', 'head_per_stage_3',
)
DIMENSION_FIELDS = ('B1', 'B2', 'H', 'D1', 'D2', 'Weight', 'D')
MODEL_FIELDS = {2:'motor_kw', 3:'motor_hp', 4:'max_operating_pressure_bar',
                6:'connection', 7:'stages', 13:'weight_kg'}
VARIANTS = ('KVC', 'KV', 'KVN', 'KVD', 'KVSD')
CURRENCIES = ('USD', 'RMB', 'MYR')


def generate(source, migration_path):
    book = load_workbook(source, data_only=True, read_only=True)
    data = embedded_json(DATA, 'const data=')
    prices = embedded_json(PRICE, 'Object.freeze(')
    existing = {item['model']: item for item in data['models']}
    existing_prices = {item['model'] for item in prices['models']}
    specs = [(number, row) for number, row in enumerate(book['KV'].values, 1)
             if isinstance(row[1], str) and re.fullmatch(r'KV \d+-\d+(?:-\d+)?', row[1])]
    selected = [(number, row) for number, row in specs
                if row[1].startswith(('KV 20-', 'KV 100-')) and row[1] not in existing]
    assert len({row[1] for _, row in specs}) == len(specs), 'Workbook contains duplicate model names'
    assert {row[1] for _, row in selected if row[1].startswith('KV 20-')} == {'KV 20-30-1', 'KV 20-40-1'}
    assert sum(row[1].startswith('KV 100-') for _, row in selected) == 17
    assert not existing_prices.intersection(row[1] for _, row in selected)

    catalogue = []
    for number, row in selected:
        name = row[1]
        size = int(name.split()[1].split('-')[0])
        assert isinstance(row[6], str) and all(
            isinstance(row[i], (int, float)) and row[i] > 0 for i in (2,3,4,7,8,9,10,11,12,13)
        ), f'Missing catalogue spec for {name}'
        group = dimension_group(data['dimension_groups'], size)
        assert group['labels'] == {20:{'L':280,'W':280}, 100:{'L':365,'W':366}}[size]
        dims = dict(zip(DIMENSION_FIELDS, row[8:15]))
        dims.update(group['labels'], drawing=group['image'])
        model = {
            'id':f'KV:{name}', 'model':name, 'series':f'KV {size}', 'source_row':number,
            'dimensions':dims,
            **{field:row[index] for index, field in MODEL_FIELDS.items()},
        }
        catalogue.append(model)
        prices['models'].append({
            'id':model['id'], 'model':name, 'sourceRow':number, 'motor_kw':row[2],
            'motor_hp':row[3], 'connection':row[6], 'catalogueOnly':True,
            'pricesByCurrency':{currency:dict.fromkeys(VARIANTS, 0) for currency in CURRENCIES},
            'rarityByCurrency':{currency:dict.fromkeys(VARIANTS, 'common') for currency in CURRENCIES},
        })

    curve_rows = {row[4]:(n,row) for n,row in enumerate(book['KV Data'].values,1) if row[4] in {*data['curves'], 'KV 100'}}
    kv100_number, kv100 = curve_rows['KV 100']
    assert all(value is None for value in kv100[5:172]), 'Review KV 100 curve data before continuing'
    comparison = []
    for family, curve in data['curves'].items():
        n, row = curve_rows[family]
        for j, field in enumerate(CURVE_FIELDS):
            points = list(row[5+20*j:25+20*j])
            if all(isinstance(x,(int,float)) for x in points) and curve.get(field) != points:
                comparison.append(f'- {family}, KV Data row {n}, {field}: workbook differs from baseline.')
        for j, key in enumerate(('full','medium','small')):
            value = row[165+j]
            if isinstance(value,(int,float)) and value != curve.get('shutoff_power_per_impeller_kw',{}).get(key):
                comparison.append(f'- {family}, KV Data row {n}, {key} zero-flow power: workbook {value}, baseline {curve.get("shutoff_power_per_impeller_kw",{}).get(key)}.')
        if isinstance(row[171],(int,float)) and row[171] != curve.get('speed_rpm'):
            comparison.append(f'- {family}, KV Data row {n}, speed differs from baseline.')

    differences = []
    for n,row in specs:
        current = existing.get(row[1])
        if not current:
            continue
        fields = [(field,current.get(field),row[i]) for i,field in MODEL_FIELDS.items() if current.get(field)!=row[i]]
        fields += [(field,current.get('dimensions',{}).get(field),value)
                   for field,value in zip(DIMENSION_FIELDS,row[8:15])
                   if current.get('dimensions',{}).get(field)!=value]
        if fields:
            differences.append(f'- {row[1]} (KV row {n}): ' + ', '.join(
                f'{field} {old} → {new}' for field,old,new in fields))

    # Keep catalogue-only records outside the models array consumed by hydraulic
    # selectors. KV 20 has a shared curve but these two rows have no verified mix.
    data['catalogue_only_models'] = catalogue
    data['catalogue_extension'] = source.name
    prices['catalogueExtension'] = source.name
    dump = lambda value: json.dumps(value,separators=(',',':'),ensure_ascii=False,allow_nan=False)
    DATA.write_text("/* KV engineering data with verified V1.6 catalogue-only models. */\n"
                    "(()=>{'use strict';const data="+dump(data)+";globalThis.KeySuiteKVData=Object.freeze(data);})();\n")
    PRICE.write_text("/* KV price-list seed data with the V1.6 catalogue extension. */\n"
                     "(()=>{'use strict';window.KeySuiteKVPriceData=Object.freeze("+dump(prices)+");})();\n")

    literal = lambda value: "'" + str(value).replace("'", "''") + "'"
    values = ',\n'.join('  (' + ', '.join((literal(model['id']), literal(model['model']),
                       str(model['source_row']), literal(source.name))) + ')' for model in catalogue)
    migration_path.write_text(
        "-- KeySuite V5.01.12. Insert missing KV catalogue rows with existing price and rarity defaults.\n"
        "begin;\ninsert into public.ks_products_kv (id, model, source_row, source_workbook) values\n"
        + values + "\non conflict do nothing;\ncommit;\n")

    rows = '\n'.join(f"| {m['model']} | {m['source_row']} | {m['motor_kw']} | {m['motor_hp']} | "
                     f"{m['stages']} | {m['weight_kg']} |" for m in catalogue)
    workbook_names = {row[1] for _,row in specs}
    report = f"""# KV V1.6 workbook comparison

Source: {source.name}. SHA-256 `{hashlib.sha256(source.read_bytes()).hexdigest()}`.
Compared {len(specs)} workbook model rows against {len(existing)} V5.01.11 hydraulic catalogue records.
{len(workbook_names & existing.keys())} model names matched. Existing catalogue rows and curves were retained.

## New catalogue models

| Model | KV row | Motor kW | Motor HP | Stages | Weight kg |
|---|---:|---:|---:|---:|---:|
{rows}

The two KV 20 additions are the complete difference for that size. Both use DN50 (G2), 26 bar and 280 × 280 mm base dimensions. KV 100 uses DN100, 32 bar and 365 × 366 mm base dimensions. Heights and B1/B2/D1/D2 come from KV columns I–N. KV Dimension columns F and K supply the base dimensions. Existing packaged drawings cover both groups. The workbook's D column displays “-” for these models.

## Hydraulic data required for release

- KV Data row 14 supplies the existing KV 20 full and medium head and efficiency samples, NPSHr, flow, and shutoff power per impeller. The new KV 20 rows both show the unsuffixed model number in Model2 and give only total stage count. They do not identify the impeller mix for the new suffixes. V5.00.41 previously documented the same issue for other suffix models. A mix or a model-specific curve is required for each new KV 20 entry.
- KV Data row {kv100_number} has a KV 100 heading and empty performance cells. KV 100 flow, head, efficiency, NPSHr, shaft or shutoff power, rated speed, and applicable impeller mixes are absent.
- The new rows have motor kW and HP. Commercial displays omit unverified motor speed, pole, voltage and efficiency details for catalogue-only models.
- The Material tab supplies seal and elastomer labels. The release uses the existing five KV price columns. It initializes prices to zero and rarity to Common. The workbook includes no source prices for the added models.
- All 19 entries are catalogue-only. Product Curve, Performance Curve PDF and duty-based Selection require the missing hydraulic inputs.

## Differences in existing records

The following differences were observed in shared fields. None was imported.

{chr(10).join(differences) or 'All compared specification values matched.'}

{chr(10).join(comparison) or 'All populated baseline curve fields compared in KV Data matched.'}

## Remaining workbook entries

Out-of-scope model names were excluded from this incremental update. The workbook-only entries outside KV 20 and KV 100 number {len(workbook_names - existing.keys() - {m['model'] for m in catalogue})}.
"""
    (ROOT/'KV_WORKBOOK_COMPARISON_V50112.md').write_text(report)
    print(f'Added {len(catalogue)} catalogue entries; {len(differences)} existing model differences; {len(comparison)} curve differences.')


if __name__ == '__main__':
    generate(Path(sys.argv[1]), Path(sys.argv[2]))
