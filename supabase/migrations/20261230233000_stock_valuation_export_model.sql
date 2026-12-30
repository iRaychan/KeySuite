-- Local candidate. Requires the corrected V5.02.28 migration.
begin;
set local lock_timeout = '5s';

do $migration$
declare
  target regprocedure := 'keystock.reporting_v50205(text)'::regprocedure;
  original text := pg_get_functiondef(target);
  patched text;
  before_acl aclitem[];
  before_owner oid;
  old_projection constant text := $original$
      concat_ws(' · ',
        coalesce((
          select keystock.pump_model_name_v50226(c.family,d.model,c.phase)
          from public.ks_horizontal_pump_configurations c
          where d.key=c.family||':'||c.model_id and cfg.variant=keystock.pump_slot_code_v50226(c.family,c.phase)
        ),case$original$;
  new_projection constant text := $replacement$
      coalesce(pump.commercial_model,case
        when d.family in ('ES','ISO','SO','HSC') then
          concat_ws(' · ',
            case when d.model ~ '^[0-9]' then d.family||' '||d.model else d.model end,
            nullif(regexp_replace(btrim(cfg.variant),'[[:space:]]*/[[:space:]]*','/','g'),''))
        when d.family='BDX' and cfg.variant in ('BDX:1Ph','BDX:3Ph')
          and d.model ~ '[0-9][MT]?$' then
          regexp_replace(d.model,'[MT]$','')||case cfg.variant when 'BDX:3Ph' then 'T' else 'M' end
        when d.family in ('BFI','BFIN') and cfg.variant in ('BFI:1Ph','BFI:3Ph','BFIN:1Ph','BFIN:3Ph')
          and d.model ~ '^BFIN? [0-9]' and d.model ~ '[0-9]T?$' then
          split_part(cfg.variant,':',1)||regexp_replace(regexp_replace(d.model,'^BFIN?',''),'T$','')
            ||case when cfg.variant like '%:3Ph' then 'T' else '' end
        when d.family='BSV' and cfg.variant in ('MA','T') then
          coalesce((select p.model||'-'||p.poles||v.variant
            from public.ks_bsv_products_v50043 p
            join public.ks_bsv_variant_availability_v50043 v on v.model=p.model
            where p.model=d.model and v.variant=cfg.variant),d.model)
        when d.family='BSW' and cfg.variant in ('M','MA','T','TA') then
          coalesce((select v.model||v.variant from public.ks_bsw_variant_availability_v50036 v
            where v.model=d.model and v.variant=cfg.variant),d.model)
        when (d.family in ('CHC','CHC_G1','CHC_G2') and cfg.variant in ('CHC','CHCN','CHCS')
              and d.model ~ '^CHC[NS]? ')
          or (d.family='CR' and cfg.variant in ('CR','CRS','CRN') and d.model ~ '^CR[SN]? ')
          or (d.family='KV' and cfg.variant in ('KV','KVC','KVN','KVD','KVSD') and d.model ~ '^KV([CND]|SD)? ')
          then cfg.variant||substr(d.model,strpos(d.model,' '))
        else d.model end) as export_model,
      concat_ws(' · ',
        coalesce(pump.commercial_model,case$replacement$;
  stock_code_join constant text := $anchor$    left join keystock.model_stock_codes oem on (oem.company_id,oem.item_key)=(tenant,d.key)$anchor$;
  pump_lookup constant text := $lookup$    left join lateral (
      select (
        select keystock.pump_model_name_v50226(c.family,d.model,c.phase)
        from public.ks_horizontal_pump_configurations c
        where d.key=c.family||':'||c.model_id and cfg.variant=keystock.pump_slot_code_v50226(c.family,c.phase)
      ) as commercial_model
    ) pump on true
$lookup$;
begin
  if original is distinct from (select installed_ddl from keystock.v50228_function_baseline
      where signature='keystock.reporting_v50205(text)')
    or length(original)-length(replace(original,old_projection,'')) <> length(old_projection)
    or length(original)-length(replace(original,stock_code_join,'')) <> length(stock_code_join)
  then raise exception 'Expected the corrected V5.02.28 valuation function'; end if;

  select proacl,proowner into strict before_acl,before_owner from pg_proc where oid=target;
  patched := replace(replace(original,old_projection,new_projection),stock_code_join,pump_lookup||stock_code_join);
  execute patched;
  if exists (select from pg_proc where oid=target
      and (proacl,proowner) is distinct from (before_acl,before_owner))
  then raise exception 'Valuation function grants or owner changed'; end if;
end
$migration$;

commit;
