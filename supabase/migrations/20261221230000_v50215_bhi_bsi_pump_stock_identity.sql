begin;
set local lock_timeout = '5s';

-- Prevent receipts or mapping edits between the empty-baseline check and cutover.
lock table keystock.configurations, keystock.groups, keystock.mappings, keystock.series_mappings
  in share row exclusive mode;

do $migration$
declare
  target record;
  before_fn pg_catalog.pg_proc%rowtype;
  ddl text;
  previous_source text;
  new_source text;
  physical_code text;
begin
  if exists (select 1 from keystock.configurations
      where upper(trim(split_part(item_key,':',1))) in ('BHI','BSI'))
    or exists (select 1 from keystock.mappings
      where upper(trim(split_part(item_key,':',1))) in ('BHI','BSI'))
    or exists (select 1 from keystock.series_mappings where series_key in ('BHI','BSI'))
    or exists (select 1 from keystock.groups where kind='linked' and not retired
      and (series_key in ('BHI','BSI') or split_part(item_key,':',1) in ('BHI','BSI')))
  then
    raise exception 'BHI/BSI stock configurations or legacy links exist. Stop for a separate inventory reconciliation.';
  end if;

  -- Replace the two existing catalogue branches and guards in place.
  for target in select * from (values
    ('keystock.catalog()'::regprocedure,'0c238724a7c965a63a644ff65c03a902','bhi','keystock.catalogue_before_v50215_bhi()',false),
    ('keystock.catalogue_before_v50215_bhi()'::regprocedure,'314919d60acd7b0fc80489578d58c671','bsi','keystock.catalogue_before_v50214()',false),
    ('keystock.bhi_configuration_guard()'::regprocedure,'2d5d540fcef82dacfb1523cf3a3ed6f0','bhi',null,true),
    ('keystock.bsi_configuration_guard()'::regprocedure,'1e2555957fda1d823efc458a4cfd676e','bsi',null,true)
  ) as targets(fn, body, family, predecessor, is_guard)
  loop
    select * into strict before_fn from pg_catalog.pg_proc where oid=target.fn;
    if md5(before_fn.prosrc)<>target.body or before_fn.prosecdef<>target.is_guard
      or has_function_privilege('anon', target.fn, 'EXECUTE')
      or has_function_privilege('authenticated', target.fn, 'EXECUTE')
    then raise exception 'Unexpected function or privileges: %',target.fn; end if;

    physical_code := case target.family when 'bhi' then $expr$'BHI:'||sku.phase$expr$
      else $expr$(case sku.material when 'SS316' then 'BSIN:' when 'SS304' then 'BSI:' end)||sku.phase$expr$ end;
    ddl := pg_get_functiondef(target.fn);
    previous_source := before_fn.prosrc;
    if target.is_guard then
      new_source := format($guard$
begin
  if upper(trim(split_part(new.item_key,':',1)))=%1$L and (
    not exists(select 1 from public.ks_%2$s_skus sku
      where new.item_key=%3$L||sku.id and new.variant=(%4$s))
    or exists(select 1 from keystock.groups g where g.company_id=new.company_id
      and g.kind='linked' and (g.series_key=%1$L or g.item_key=new.item_key)
      and new.selections ? g.id::text)
  ) then raise exception 'Select the exact %2$s material and phase configuration' using errcode='23514'; end if;
  return new;
end $guard$,upper(target.family),target.family,upper(target.family)||':',physical_code);
    else
      new_source := format($catalogue$
  select * from %s
  union all
  select %L||sku.id,%L,sku.model,'B.G.Reich',
    jsonb_build_array(jsonb_build_object('code',%s,'label',%s))
  from public.ks_%s_skus sku
$catalogue$,target.predecessor,upper(target.family)||':',upper(target.family),physical_code,physical_code,target.family);
    end if;
    if length(ddl)-length(replace(ddl,previous_source,''))<>length(previous_source) then
      raise exception 'Unmatched function body: %',target.fn;
    end if;
    execute replace(ddl,previous_source,new_source);
    if not exists(select 1 from pg_catalog.pg_proc p where p.oid=target.fn
      and p.prosrc=new_source and p.proowner=before_fn.proowner
      and p.proacl is not distinct from before_fn.proacl and p.prosecdef=before_fn.prosecdef
      and p.proconfig is not distinct from before_fn.proconfig and p.provolatile=before_fn.provolatile)
    then raise exception 'Function metadata changed: %',target.fn; end if;
  end loop;

  if exists (
    (select family,choices->0->>'code' as code,count(*) from keystock.catalog()
      where family in ('BHI','BSI') group by 1,2
     except select * from (values ('BHI','BHI:1Ph',35::bigint),('BHI','BHI:3Ph',41),
       ('BSI','BSI:1Ph',46),('BSI','BSI:3Ph',53),('BSI','BSIN:1Ph',46),('BSI','BSIN:3Ph',53)) expected)
  ) or (select count(*) from keystock.catalog() where family in ('BHI','BSI'))<>274
  then raise exception 'Unexpected BHI/BSI stock catalogue counts'; end if;
end
$migration$;

commit;
