"""Generate the reviewed migration and browser catalogue from reconciled records."""
import argparse
import json
from pathlib import Path
import re

APP = Path(__file__).resolve().parents[1]
DB = APP / "supabase"
BASELINE = DB / "migrations/20270101210000_v50230_bpt_bmb_hsc.sql"
DEST = DB / "migrations/20270102213000_v50231_pump_catalogues.sql"
GROUPS = ("POOL", "PM", "CHCA", "MOVITEK")
NEW_FAMILIES = ",".join(f"'{name}'" for name in GROUPS)


def literal(value):
    if value is None:
        return "null"
    if type(value) in (int, float):
        return str(value)
    return "'" + str(value).replace("'", "''") + "'"


def values(table, columns, rows):
    return (f"insert into {table} ({','.join(columns)}) values\n  " +
            ",\n  ".join("(" + ",".join(map(literal, row)) + ")" for row in rows) + ";\n")


def definitions(original):
    code = original.split("-- Compile each complete definition once in dependency order.\n", 1)[1]
    code = code.rsplit("\ncommit;", 1)[0]
    assert code.count("CREATE OR REPLACE FUNCTION ") == 14
    code = code.replace("'BMB','BPT'", "'BMB','BPT',"+NEW_FAMILIES)
    code = code.replace("when family in ('BSW-G','BSS','JET','BMB')",
                        "when family in ('BSW-G','BSS','JET','BMB','POOL')")
    code = code.replace("when family='BPT' and slot=0 then 'SKU'",
                        """when family='BPT' and slot=0 then 'SKU'
    when family in ('CHCA','MOVITEK') then family||case slot when 101 then '' when 102 then 'S' when 103 then 'N' end""")
    code = code.replace("select model||case when family in", """select case
    when family in ('CHCA','MOVITEK') then split_part(model,' ',1)||
      case slot when 101 then '' when 102 then 'S' when 103 then 'N' end||substr(model,strpos(model,' '))
    when family='PM' then model
    else model||case when family in""").replace("else case slot when 3 then 'T' else '' end end\n", "else case slot when 3 then 'T' else '' end end end\n")
    code = code.replace("case when c.phase=0 then '' else ' · '", """case when c.phase=0 then ''
                 when m.family in ('CHCA','MOVITEK') then ' · '||m.outlet
                 else ' · '""")
    code = code.replace("case c.phase when 0 then null when 3 then '3Ph' else '1Ph' end",
                        "case when c.phase=0 then null when c.phase in (3,101,102,103) then '3Ph' else '1Ph' end")
    code = code.replace("when 'BPT' then null when 'BMB' then 'CI / CI / CS'",
                        """when 'BPT' then null when 'BMB' then 'CI / CI / CS'
          when 'POOL' then 'Technopolymer'
          when 'PM' then case m.product_group when 'Mini' then 'Technopolymer'
            when 'SIL-PM' then 'CI / CI / SS' else 'Stainless Steel 304' end
          when 'CHCA' then case c.phase when 102 then 'Stainless Steel 304'
            when 103 then 'Stainless Steel 316' else 'Standard construction' end
          when 'MOVITEK' then case c.phase when 102 then 'Stainless Steel 304'
            when 103 then 'Stainless Steel 316' else 'Standard construction' end""")
    code = code.replace('@.product_family == "BPT"', '@.product_family == "BPT" || '+
                        ' || '.join(f'@.product_family == "{family}"' for family in GROUPS))
    return code


def seed(data):
    models, configs = [], []
    families = data["complete"] | {family: group["models"] for family, group in data["vertical"].items()}
    for family, products in families.items():
        for m in products:
            models.append((family, m["id"], m["model"], m["series"], m["motor_kw"], m["motor_hp"],
                           m.get("inlet", m.get("connection")), m.get("outlet", m.get("connection")),
                           m["max_pressure_bar"], m.get("max_inlet_bar"), m.get("stages"), m.get("weight_kg"), m.get("max_rpm")))
            configs += [(family, m["id"], int(slot), rarity) for slot, rarity in m["slots"].items()]
    return values("public.ks_horizontal_pump_models",
                  ("family","id","model","product_group","kw","hp","inlet","outlet","max_pressure",
                   "inlet_pressure","stages","weight_kg","max_rpm"), models) + "\n" + values(
                       "public.ks_horizontal_pump_configurations", ("family","model_id","phase","default_rarity"), configs)


def build(args):
    data = json.loads(args.catalogue.read_text())
    production = json.loads(args.constraints.read_text())
    v30_check = (DB/"verify_v50230.sql").read_text()
    expectations = v30_check.split("with expected(signature,fingerprint,owner_name,acl) as (values", 1)[1].split("), functions as (", 1)[0]
    assert expectations.count("postgres','{") == 23
    guards = "\n".join(f"    ({literal(name)},{literal(production[name])})," for name in (
        "pump_family_v50228", "pump_rate_family_v50228", "pump_slot_v50228",
        "pump_model_id_v50226", "pump_ratings_v50230", "pump_pressure_v50228")).rstrip(",")
    parts = [f"""begin;
set local lock_timeout = '5s';
set local check_function_bodies = on;

do $guard$
declare drift text;
begin
  with expected(signature,fingerprint,owner_name,acl) as (values{expectations})
  select string_agg(signature, ', ' order by signature) into drift
  from expected e left join pg_proc p on p.oid=to_regprocedure(signature)
  where md5(pg_get_functiondef(p.oid)) is distinct from fingerprint
    or pg_get_userbyid(p.proowner) is distinct from owner_name or p.proacl::text is distinct from acl;
  if drift is not null then raise exception 'V5.02.30 function drift: %', drift; end if;
  with expected(name, definition) as (values
{guards}
  )
  select string_agg(e.name, ', ' order by e.name) into drift from expected e
  left join pg_constraint c on c.conname=e.name and c.convalidated and c.connamespace='public'::regnamespace
  where pg_get_constraintdef(c.oid) is distinct from e.definition;
  if drift is not null then raise exception 'V5.02.30 constraint drift: %', drift; end if;
  if exists (select 1 from public.ks_horizontal_pump_models where family in ({NEW_FAMILIES}))
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BPT')<>5
    or (select count(*) from public.ks_horizontal_pump_configurations where family='BMB')<>27
    or (select count(*) from public.ks_hsc_catalogue where id in ('hsc-150-38','hsc-200-30','hsc-200-38','hsc-250-30'))<>4
  then raise exception 'Unexpected catalogue baseline or V5.02.31 already applied'; end if;
end $guard$;

alter table public.ks_horizontal_pump_models
  add column max_rpm integer,
  add constraint pump_rpm_v50231 check (
    (family='PM' and max_rpm is not null and max_rpm>0) or (family<>'PM' and max_rpm is null)
  ),
  drop constraint pump_family_v50228,
  add constraint pump_family_v50228 check ({production["pump_family_v50228"][6:]} or family in ({NEW_FAMILIES})),
  drop constraint pump_model_id_v50226,
  add constraint pump_model_id_v50226 check (
    {production["pump_model_id_v50226"][6:]}
    or (id=lower(replace(model,' ','-')) and (
      (family='POOL' and starts_with(model,'XL Pool '))
      or (family='PM' and model ~ '^(BFI |BDX |Mini |SIL )')
    ))
  );
alter table public.ks_horizontal_pump_configurations
  add column default_rarity text not null default 'many' check (default_rarity in ('many','common','rare')),
  drop constraint pump_slot_v50228,
  add constraint pump_slot_v50228 check (
    {production["pump_slot_v50228"][6:]}
    or (family='POOL' and (phase=3 or (phase=1 and model_id in ('pool-120','pool-150','pool-200','pool-250','pool-300'))))
    or (family='PM' and ((model_id='sil-100-32pm' and phase=3) or (model_id<>'sil-100-32pm' and phase=1)))
    or (family in ('CHCA','MOVITEK') and phase in (101,102,103))
  );
alter table public.ks_horizontal_pump_rates
  drop constraint pump_rate_family_v50228,
  add constraint pump_rate_family_v50228 check ({production["pump_rate_family_v50228"][6:]} or family in ({NEW_FAMILIES}));
""", seed(data), definitions(BASELINE.read_text()), """
-- Independent seal schedules. The blank company ID marks the approved source defaults.
create table public.ks_vertical_seal_prices_v50231 (
  company_id text not null default public.keysuite_current_company_id(),
  family text not null,
  seal_group text not null,
  ca_sic numeric(12,2) not null check(ca_sic>=0),
  sic_sic numeric(12,2) not null check(sic_sic>=0),
  tc_tic numeric(12,2) not null check(tc_tic>=0),
  primary key(company_id,family,seal_group),
  check((family='CHCA' and seal_group in ('1–5','8–20','32–90','120–200','320'))
    or (family='MOVITEK' and seal_group='8–20'))
);
alter table public.ks_vertical_seal_prices_v50231 enable row level security;
revoke all on public.ks_vertical_seal_prices_v50231 from public, anon, authenticated;
grant select,insert,update on public.ks_vertical_seal_prices_v50231 to authenticated;
create policy read_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for select to authenticated using (
  company_id in ('', public.keysuite_current_company_id()) and keystock.horizontal_pump_in_scope(family)
  and (public.keysuite_can_view_costing_breakdown_v50031()
       or public.keysuite_permission_level_textid_v40401('manage_price_list') in ('view','full'))
);
create policy insert_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for insert to authenticated with check (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
);
create policy update_series_seals_v50231 on public.ks_vertical_seal_prices_v50231 for update to authenticated using (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
) with check (
  company_id<>'' and company_id=public.keysuite_current_company_id() and keystock.horizontal_pump_in_scope(family)
  and public.keysuite_permission_level_textid_v40401('manage_price_list')='full'
);
""", values("public.ks_vertical_seal_prices_v50231", ("company_id","family","seal_group","ca_sic","sic_sic","tc_tic"),
            [("",fam,group,*amounts) for fam,groups in data["seals"].items() for group,amounts in groups.items()]),
             """
do $verify$
begin
  if (select count(*) from public.ks_horizontal_pump_configurations where family='POOL')<>18
    or (select count(*) from public.ks_horizontal_pump_configurations where family='PM')<>12
    or (select count(*) from public.ks_horizontal_pump_configurations where family='CHCA')<>1194
    or (select count(*) from public.ks_horizontal_pump_configurations where family='MOVITEK')<>114
    or not array['POOL','PM','CHCA','MOVITEK']::text[] <@ keysuite_staff.oem_price_groups()
  then raise exception 'V5.02.31 catalogue verification failed'; end if;
end $verify$;

commit;
"""]
    DEST.write_text("\n".join(parts), encoding="utf-8")
    public_catalogue = data["vertical"]
    (APP/"vertical-pump-data-v50231.js").write_text(
        "/* Generated by tools/import_v50231.py from the approved engineering masters. */\n"
        "globalThis.KeySuiteVerticalPumpData = "+json.dumps(public_catalogue, ensure_ascii=False, separators=(",", ":"))+";\n",
        encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalogue", type=Path)
    parser.add_argument("constraints", type=Path)
    build(parser.parse_args())
