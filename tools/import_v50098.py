"""Extract the original workbook cells used by V5.00.98. Requires openpyxl."""
import json
import re
import sys
from pathlib import Path

from openpyxl import load_workbook

ROOT = Path(__file__).resolve().parents[1]
SOURCE = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'source'


def workbook(name):
    return load_workbook(SOURCE / name, read_only=True, data_only=True)


def write_js(path, statement, data):
    (ROOT / path).write_text(statement + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ');\n')


def pumps(code):
    name = f'004 - {code} 261130 - V1.0.xlsx'
    with_rows = workbook(name)
    specs = {row[1]: row for row in with_rows[f'{code} Data'].iter_rows(min_row=4, values_only=True) if row[1]}
    price_rows = [(number, row) for number, row in enumerate(with_rows['Price Column'].values, 1) if number >= 4 and row[2]]
    assert len(specs) == len(price_rows) == len({row[2] for _, row in price_rows})
    for number, row in price_rows:
        base, kw, hp, inlet, outlet, pole, material = specs[row[2]][1:8]
        family = re.match(r'B\d', base)[0] if code == 'B' else 'BCP ' + base.split()[1].split('-')[0]
        for phase, suffix, rarity, cost in [('1Ph', 'M', row[4], row[5]), ('3Ph', 'T', row[7], row[8])]:
            if cost is None:
                assert rarity is None
                continue
            assert isinstance(cost, (float, int)) and cost >= 0
            assert rarity.lower() in ('many', 'common', 'rare', 'fixed')
            model = base + suffix
            yield dict(id=f'{code.lower()}:{model.lower()}', family=code, group=family, model=model, base=base,
                       kw=kw, hp=hp, inlet=inlet, outlet=outlet, pole=int(pole[0]), phase=phase,
                       material=material, source_row=number, source_workbook=name,
                       price_myr=cost, rarity_myr=rarity.lower())


def chc():
    w = workbook('004 - CHC G2 261129 - V1.3 - Motor Stool.xlsx')
    family_cols = list(w['Motor Stool'].values)[2][5:10]
    families = [[int(n) for n in re.findall(r'\d+', header)] for header in family_cols]
    ratings = [[None if cell == '-' else cell for cell in row[1:10]]
               for row in w['Motor Stool'].iter_rows(min_row=4, values_only=True) if row[2] is not None]
    assert [rating[2] for rating in ratings if rating[1] == 150] == [1060]
    dims = list(w['CHC Dimension'].values)
    envelopes = {int(n): [l, width] for series, l, width in zip(dims[2][2:], dims[3][2:], dims[4][2:])
                 for n in re.findall(r'\d+', series)}
    catalogue = {}
    for row in w['CHC'].iter_rows(min_row=3, values_only=True):
        if not row[1] or not re.fullmatch(r'CHC \d+-\d+(?:-[A-Z0-9]+)*', str(row[1]), re.I):
            continue
        model, kw, hp = row[1:4]
        series = row[5]
        b1, b2, height, d1, d2, weight = row[11:17]
        l, width = envelopes[int(series.split()[-1])]
        assert model not in catalogue, model
        catalogue[model] = dict(hp=hp, kw=kw, dimensions=dict(b1=b1,b2=b2,height=height,d1=d1,d2=d2,weight=weight,pumpL=l,pumpW=width))
    return dict(version='261129-V1.3',prefix='CHC',families=families,ratings=ratings,catalogue=catalogue)


def update_seed(rows):
    migration, = (ROOT / 'supabase/migrations').glob('*_v50098_b_bcp_catalogue.sql')
    text = migration.read_text()
    first, rest = text.split('-- BEGIN GENERATED SEED\n', 1)
    _, last = rest.split('-- END GENERATED SEED', 1)
    cols = ('id', 'family', 'model', 'base', 'phase', 'source_row', 'source_workbook', 'price_myr', 'rarity_myr')
    def literal(value):
        return "'" + value.replace("'", "''") + "'" if isinstance(value, str) else str(value)
    values = ',\n'.join('  (' + ','.join(literal(row[col]) for col in cols) + ')' for row in rows)
    seed = ('insert into public.ks_products_bc\n'
            '  (id,family,model,base_model,phase,source_row,source_workbook,price_myr,rarity_myr)\n'
            'values\n' + values + '\non conflict (id) do nothing;\n')
    migration.write_text(first + '-- BEGIN GENERATED SEED\n' + seed + '-- END GENERATED SEED' + last)


if __name__ == '__main__':
    rows = [*pumps('B'), *pumps('BCP')]
    assert len(set(row['id'] for row in rows)) == len(rows)
    write_js('bc-pump-data-v50098.js', 'window.KeySuiteBCData=Object.freeze(', rows)
    data = chc()
    write_js('selector/motor-stool-v13.js', 'globalThis.KeySuiteCHCG2Data=Object.freeze(', data)
    update_seed(rows)
    print(f'{len(rows)} available B/BCP SKUs, {len(data["catalogue"])} G2 models, {len(data["ratings"])} HP ratings')
