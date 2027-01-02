"""Reconcile the supplied workbook revisions and generate release data."""
import argparse
from collections import Counter
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
import re

from openpyxl import load_workbook


APP = Path(__file__).resolve().parents[1]
FILES = {
    "Pool": "004 - Pool -  270102 - V1.0.xlsx",
    "PM": "004 - PM -  270102 - V1.0.xlsx",
    "CHCA": "004 - CHCA 270102 - V1.0.xlsx",
    "Movitek": "004 - Movitek 270102 - V1.0.xlsx",
}
CURVES = ("flow", "efficiency", "npshr", "head_per_stage", "efficiency_2",
          "head_per_stage_2", "efficiency_3", "head_per_stage_3")
RARITIES = {"many", "common", "rare"}
ENGINEERING_ROWS = re.compile(r"(?:CHCA|Movitek|CHCAS|CHCAN) (\d+(?:-\d+)+)\s*$")


def number(value):
    return value if type(value) in (int, float) else None


def phase_pumps(label, workbook):
    book = {r[2]: r for r in list(workbook["Pricelist"].values)[3:]}
    models = []
    for row in workbook[label].values:
        model = row[1]
        if model not in book:
            continue
        kw, hp, pressure = row[2:5]
        price_row = book[model]
        if label == "Pool":
            group = "XL Pool" if model.startswith("XL ") else "Pool"
            if model == "XL Pool 655":
                assert isinstance(hp, datetime)
                hp = 5.5
            rpm = None
            inlet, outlet = row[5:7]
            phases = {slot: price_row[i].lower() for slot, i in [(1, 3), (3, 5)] if price_row[i]}
            assert price_row[4] in (0, None) and price_row[6] in (0, None)
        else:
            group = {"BFI": "BFI-PM", "BDX": "BDX-PM", "SIL": "SIL-PM", "Mini": "Mini"}[model.split()[0]]
            rpm, inlet, outlet = row[5:8]
            phases = {{"1Ph": 1, "3Ph": 3}[row[9]]: price_row[3].lower()}
            assert price_row[4] in (0, None)
        assert number(kw) and number(hp) and number(pressure) and inlet and outlet
        assert set(phases.values()) <= RARITIES
        models.append(dict(id=model.lower().replace(" ", "-"), model=model, series=group,
                           motor_kw=kw, motor_hp=hp, max_pressure_bar=pressure, inlet=inlet,
                           outlet=outlet, max_rpm=rpm, slots=phases))
    assert len(models) == len(book) == len({m["id"] for m in models})
    assert Counter(s for m in models for s in m["slots"]) == (
        {1: 5, 3: 13} if label == "Pool" else {1: 11, 3: 1})
    return models


def price_materials(label, source):
    by_currency = []
    for sheet in source.worksheets[:2]:
        rows = list(sheet.values)
        assert all(value is None for value in rows[1][3:]), "Review supplied multipliers"
        prices = {}
        for row in rows[4:]:
            if row[2] is None:
                continue
            match = ENGINEERING_ROWS.fullmatch(row[2])
            assert match and row[2].split()[0] in (("CHCA", "Movitek") if label == "Movitek" else ("CHCA",))
            name = label + " " + match[1]
            slots = {101+i: str(row[4+i*2]).lower() for i in range(3)}
            assert name not in prices and set(slots.values()) <= RARITIES
            assert all(row[i] in (None, 0) for i in (3, 5, 7)), "Review supplied prices"
            prices[name] = slots
        by_currency.append(prices)
    assert by_currency[0] == by_currency[1]
    seals = list(source["Mech Seal"].values)
    assert [r[2] for r in seals[4:7]] == ["Car / Sic", "Sic / Sic", "TuC / Tic"]
    groups = [("1–5", 1, 5), ("8–20", 8, 20), ("32–90", 32, 90), ("120–200", 120, 200), ("320", 320, 320)]
    seal_defaults = {group: [row[i+3] for row in seals[4:7]]
                     for i, (group, low, high) in enumerate(groups)
                     if label == "CHCA" or any(low <= n <= high for n in (10, 15))}
    return by_currency[0], seal_defaults, groups


def dimension_sizes(label, workbook):
    rows = list(workbook[label+" Dimension"].values)
    dimensions = {}
    for col, names in enumerate(rows[2][2:], 2):
        if not names:
            continue
        for name in names.split(","):
            fields = name.split()
            # The last CHCA column also lists CR-style aliases without commas.
            if len(fields) != 2:
                continue
            values = dimensions.setdefault(name.strip().upper(), {"L": set(), "W": set()})
            for axis, index in [("L", 3), ("W", 4)]:
                value = number(rows[index][col])
                if value is not None and value > 0:
                    values[axis].add(value)
    return {name: {key: next(iter(values)) for key, values in axes.items() if len(values) == 1}
            for name, axes in dimensions.items()}


def import_vertical(label, master, price, cr):
    curves = {}
    for row in list(master[label+" Data"].values)[3:]:
        name = row[4]
        parsed = {}
        for i, name_of_curve in enumerate(CURVES):
            source = row[5+20*i:25+20*i]
            if all(number(x) is not None for x in source):
                parsed[name_of_curve] = source
            else:
                assert i >= 4 and all(x in (None, "x") for x in source), (name, name_of_curve, source)
        assert all(key in parsed for key in CURVES[:4])
        assert len(parsed["flow"]) == 20 and list(parsed["flow"]) == sorted(parsed["flow"])
        ref = cr["curves"]["CR "+name.split()[1]]
        assert all(list(values) == ref[key] for key, values in parsed.items())
        assert number(row[168]) and row[168] == ref["speed_rpm"]
        parsed["speed_rpm"] = row[168]
        curves[name] = parsed
    prices, seals, seal_groups = price_materials(label, price)
    sizes = dimension_sizes(label, master)
    mix = {r["model"].split(" ", 1)[1]: r for r in cr["models"]}
    engineering = {}
    for row_index, row in enumerate(master[label].values, 1):
        name = row[1]
        if not isinstance(name, str) or not name.startswith(label+" "):
            continue
        suffix = ENGINEERING_ROWS.fullmatch(name)[1]
        name = label+" "+suffix
        nominal = int(suffix.split("-")[0])
        series = f"{label} {nominal}"
        assert name not in engineering and name in prices and series in curves
        ref = mix[suffix]
        stages = int(row[10])
        counts = {key: ref[key] for key in ("totalImpellers", "fullImpellers", "smallImpellers", "smallestImpellers")}
        assert stages == counts["totalImpellers"] and stages == sum(list(counts.values())[1:])
        assert not counts["smallImpellers"] or "head_per_stage_2" in curves[series]
        assert not counts["smallestImpellers"] or "head_per_stage_3" in curves[series]
        assert number(row[2]) and number(row[3]) and row[9]
        values = {"B1": row[11], "B2": row[12], "H": row[13], "D1": row[14], "D2": row[15], "D": row[17]}
        verified = {key: value for key, value in values.items() if number(value) and value > 0}
        if "H" in verified and (not all(key in verified for key in ("B1", "B2")) or
                                abs(verified["H"] - verified["B1"] - verified["B2"]) > 1e-8):
            del verified["H"]
        seal_group = next(group for group, low, high in seal_groups if low <= nominal <= high)
        engineering[name] = dict(id=name.lower().replace(" ", "-"), model=name, series=series,
                                 source_row=row_index, stages=stages, connection=row[9],
                                 motor_kw=row[2], motor_hp=row[3], max_pressure_bar=row[6],
                                 max_inlet_bar=row[7] if number(row[7]) and 0<row[7]<=row[6] else None,
                                 weight_kg=number(row[16]), seal_group=seal_group,
                                 dimensions=verified, footprint={label+suffix: sizes.get(f"{label.upper()}{suffix} {nominal}", {})
                                                                for suffix in ("", "S", "N")},
                                 slots=prices[name], **counts)
    unmatched = sorted(set(prices)-set(engineering))
    assert len(engineering) == (398 if label == "CHCA" else 38)
    assert len(curves) == (18 if label == "CHCA" else 2)
    assert unmatched == (["CHCA 32-15", "CHCA 32-15-2", "CHCA 32-16", "CHCA 32-16-2"] if label == "CHCA" else [])
    return dict(base_hz=50, models=list(engineering.values()), curves=curves), seals, unmatched


def workbook(path):
    return load_workbook(path, read_only=True, data_only=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the six approved XLSX files")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    files = {label: args.source/name for label, name in FILES.items()}
    files.update({label+" prices": args.source/f"010 - {label} (Pricelist) - 270102 - V1.0  (Based).xlsx"
                  for label in ("CHCA", "Movitek")})
    cr_path = APP/"supabase/functions/shared-cr/cr-data.js"
    cr = json.JSONDecoder().raw_decode(cr_path.read_text().split("KeySuiteCRData=", 1)[1])[0]
    complete = {label.upper(): phase_pumps(label, workbook(files[label])) for label in ("Pool", "PM")}
    vertical, seals, unmatched = {}, {}, {}
    for label in ("CHCA", "Movitek"):
        family = label.upper()
        vertical[family], seals[family], unmatched[family] = import_vertical(
            label, workbook(files[label]), workbook(files[label+" prices"]), cr)
    payload = dict(complete=complete, vertical=vertical, seals=seals, unmatched=unmatched,
                   sources={path.name: sha256(path.read_bytes()).hexdigest() for path in files.values()})
    args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2)+"\n")
    print({**{k: (len(v), sum(len(m["slots"]) for m in v)) for k, v in complete.items()},
           **{k: (len(v["models"]), sum(len(m["slots"]) for m in v["models"])) for k, v in vertical.items()}})


if __name__ == "__main__":
    main()
