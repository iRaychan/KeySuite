"""Read the approved XLSX sources and emit the typed HSC application data."""
import json
import re
import sys
from pathlib import Path

from openpyxl import load_workbook


def book(pattern, data_only=True):
    paths = list(Path(sys.argv[1]).glob(pattern))
    assert len(paths) == 1, paths
    return load_workbook(paths[0], data_only=data_only)


def model(value):
    return re.sub(r"\s*-\s*", "-", value.strip())


selection = book("005 - HSC*.xlsx")
price = book("010 - HSC*.xlsx").active
baseplate = book("004 - HSC*.xlsx")["Baseplate"]
formulas = book("005 - HSC*.xlsx", False)["HSC 4P"]
assert "$C$2" in formulas["K8"].value and "$C$3" in formulas["K20"].value
assert price["C2"].value == "Multiply (1 USD)" and price["E2"].value == 6.18
assert selection["Dimension Drawing (Png)"]["C3"].data_type == "e"

dimensions = {}
for cells in list(selection["HSC Dimension"].values)[3:]:
    if not str(cells[1]).startswith("HSC "):
        continue
    _, name, w3, w4, h1, h2, h3, l1, l2, shaft, foot_l, foot_u, dna, pn_a, dnm, pn_m, weight = cells
    dimensions[model(name)] = dict(W3=w3, W4=w4, H1=h1, H2=h2, H3=h3, L1=l1, L2=l2,
        shaft_mm=shaft, footL=foot_l, footU=foot_u, suction=f"DN{dna} PN{pn_a}",
        discharge=f"DN{dnm} PN{pn_m}", casing_pressure_bar=min(pn_a, pn_m), weight_kg=weight)

materials = [cell.value for cell in price[4][4:10]]
products = []
for row, cells in enumerate(price.values, 1):
    name = cells[2]
    if not str(name).startswith("HSC "):
        continue
    name = model(name)
    products.append(dict(id=name.lower().replace(" ", "-"), model=name, sourceRow=row,
        dimensions=dimensions[name], rarity=cells[3].lower(),
        usd=dict(zip(materials, [n if n and n > 0 else None for n in cells[4:10]]))))
assert len(products) == len(dimensions) == len({p["id"] for p in products}) == 63

pumps = []
for row, cells in enumerate(selection["HSC Curve"].values, 1):
    if not str(cells[2]).startswith("HSC "):
        continue
    name = model(cells[2])
    pump = next(product for product in products if product["model"] == name)
    rpm = cells[212]
    pumps.append(dict(id=f'{pump["id"]}-{rpm}', model=name.removeprefix("HSC "), rpm=rpm,
        pole={2900: 2, 1450: 4}[rpm], impellers=cells[3:10], multiplier=cells[10],
        flowMultiplier=cells[11], flow_lps=[q / 3.6 for q in cells[12:32]],
        head_m=cells[32:52], npsh_m=cells[52:72],
        efficiency={chr(65+i): cells[72+20*i:92+20*i] for i in range(7)},
        dimensions=pump["dimensions"], sourceRow=row,
        zeroFlowPowerMultiplier=cells[213] if isinstance(cells[213], (int, float)) and cells[213] > 0 else None))
assert len(pumps) == 1

frames = {row[5]: dict(frame=row[5], gap=row[6], cChannel=row[7], bore=row[8])
          for row in baseplate.values if isinstance(row[5], int)}
hp_frames = {row[1]: row[2] for row in baseplate.values if isinstance(row[1], (int, float))}
assert set(hp_frames.values()) <= set(frames)
print(json.dumps(dict(materials=materials, usdMultiplier=price["E2"].value,
    products=products, pumps=pumps, frames=frames, hpFrames=hp_frames), ensure_ascii=False))
