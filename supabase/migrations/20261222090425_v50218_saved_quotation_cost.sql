begin;
set local lock_timeout = '5s';

create function keystock.quote_source_v50218(value jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
begin
  if jsonb_typeof(value)='object' then return value; end if;
  if jsonb_typeof(value)='string' then return (value #>> '{}')::jsonb; end if;
  return '{}'::jsonb;
exception when invalid_text_representation then return '{}'::jsonb;
end $$;

-- Return technical identity and selling information on ordinary document APIs.
create function keystock.quote_public_value_v50218(value jsonb, source boolean default false)
returns jsonb language plpgsql immutable set search_path='' as $$
declare result jsonb;
begin
  if jsonb_typeof(value)='array' then
    select coalesce(jsonb_agg(keystock.quote_public_value_v50218(x,source) order by ordinal),'[]')
      into result from jsonb_array_elements(value) with ordinality a(x,ordinal);
  elsif jsonb_typeof(value)='object' then
    select coalesce(jsonb_object_agg(k,case when k in ('pricingSource','pricing_source')
      or (k='source' and (jsonb_typeof(v)='object' or left(v #>> '{}',1)='{'))
      then keystock.quote_public_value_v50218(keystock.quote_source_v50218(v),true)
      else keystock.quote_public_value_v50218(v,false) end),'{}')
      into result from jsonb_each(value) e(k,v)
      where k not in ('costingRecord','costingAudit','costing_audit','auditCalc','fuel_comparison',
        'calculated_leaves','motor_details','motor_replacement','component_details','stock_check','stock_cost',
        'stockCost','stock_source','source_price','sourcePrice','base_myr','baseMyr','unit_cost_myr',
        'unitCostMyr','available_candidates','candidates','currency_multiplier')
        and (not source or k in ('product_family','product_id','product_group_code','technical_model','model',
          'material','variant','generation_code','pricing_mode','customer_id','stock_available','stock_warning',
          'v391_brand_id','v391_product_family','pricing_brand_id','brand_selection','v41413_price_group_code',
          'v41413_product_group_code','associated_pump_brand_id','seal_material','seal_type','elastomer','phase',
          'pump_material','motor_phase','seal_faces','seal_elastomer','quotation_manual_unit_price',
          'stock_variant','bhi_audit_ref','bsi_audit_ref','source_kind','assembly_items','source_assembly_id',
          'manual_override','assembly_price_manual','carried_final_price','calculated_price','bom_cost_status',
          'missing_bom_prices','fixed_price','include_final_discount','panel_type'));
  else
    return value;
  end if;
  return result;
end $$;

create function keystock.quote_public_document_v50218(document jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare safe jsonb; lines jsonb;
begin
  if jsonb_typeof(document)<>'object' then return document; end if;
  safe:=keystock.quote_public_value_v50218(document);
  if jsonb_typeof(document->'items')='array' and coalesce(document->>'id','')<>'' then
    select coalesce(jsonb_agg(keystock.quote_public_value_v50218(item)||jsonb_build_object('costingRecord',
      jsonb_build_object('id',document->>'id','no',coalesce(document->>'no',''),'index',ordinal-1))
      order by ordinal),'[]') into lines
    from jsonb_array_elements(document->'items') with ordinality a(item,ordinal);
    safe:=jsonb_set(safe,'{items}',lines);
  end if;
  return safe;
end $$;

create function keystock.quote_cost_scope_v50218(item jsonb, customer text)
returns boolean language plpgsql stable set search_path='' as $$
declare source jsonb:=keystock.quote_source_v50218(coalesce(item->'pricingSource',item->'pricing_source',item->'source'));
  parts jsonb:=coalesce(source->'assembly_items',item#>'{pumpsetData,bom}');
  family text:=upper(coalesce(source->>'product_family',item->>'productFamily',''));
  brand text; price_group text; part jsonb;
begin
  if jsonb_typeof(parts)='array' and jsonb_array_length(parts)>0 then
    for part in select value from jsonb_array_elements(parts) loop
      if keystock.quote_cost_scope_v50218(part,customer) is not true then return false; end if;
    end loop;
    return true;
  end if;
  if family='MANUAL' or item->>'technicalOnly'='true' then
    return not (source ?| array['source_price','base_myr','fuel_comparison','calculated_leaves','available_candidates']);
  end if;
  price_group:=upper(coalesce(nullif(source->>'v41413_price_group_code',''),
    nullif(source->>'v41413_product_group_code',''),family));
  brand:=coalesce(nullif(source->>'v391_brand_id',''),nullif(item#>>'{commercialIdentity,brandId}',''),
    nullif(item->>'brandId',''),nullif(item#>>'{pumpData,keysuite_brand_id}',''));
  case family
    when 'CHC' then
      if price_group='CHC' then price_group:=case upper(coalesce(source->>'generation_code',
        item#>>'{pumpData,generation_code}','G2')) when 'G1' then 'CHC_G1' else 'CHC_G2' end; end if;
      if price_group not in ('CHC_G1','CHC_G2') then return false; end if;
    when 'SO' then price_group:='ISO';
    when 'MOTOR' then price_group:='MOTOR'; brand:=coalesce(nullif(source->>'associated_pump_brand_id',''),brand);
    when 'GWS' then price_group:='GWS'; brand:='GWS';
    when 'KEYPLC','MANIFOLD','BASEPLATE','COUPLING' then price_group:=family; brand:='KEYLARGO';
    else price_group:=family;
  end case;
  return nullif(brand,'') is not null and nullif(price_group,'') is not null
    and coalesce(nullif(source->>'customer_id',''),customer)=customer
    and keysuite_staff.customer_price_access(customer,brand||'|'||price_group);
end $$;

-- Recover the original evidence when a filtered document is saved or revised.
-- The server resolves the reference through the same quotation visibility check.
create function keystock.quote_restore_evidence_v50218(document jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare item jsonb; prior jsonb; origin jsonb; source jsonb; previous_source jsonb; ref jsonb;
  lines jsonb:='[]'; origin_id text; origin_no text; ref_index text; customer text;
begin
  if jsonb_typeof(document->'items') is distinct from 'array' then return document; end if;
  customer:=coalesce(document->>'pricingCustomerId',document->>'customerId',document->>'customer_id');
  for item in select value from jsonb_array_elements(document->'items') loop
    ref:=item->'costingRecord';
    ref_index:=ref->>'index';
    if ref_index ~ '^[0-9]{1,8}$' and ref->>'id' in (document->>'id',document->>'revisionOf') then
      if origin_id is distinct from ref->>'id' or origin_no is distinct from ref->>'no' then
        origin_id:=ref->>'id'; origin_no:=ref->>'no';
        origin:=keystock.keysuite_history_document_v50087_raw_v50218(
          public.keysuite_current_company_id(),origin_id,origin_no)->'row_data';
      end if;
      prior:=origin->'items'->(ref_index::integer);
      source:=keystock.quote_source_v50218(coalesce(item->'pricingSource',item->'pricing_source'));
      previous_source:=keystock.quote_source_v50218(coalesce(prior->'pricingSource',prior->'pricing_source'));
      if customer is not distinct from coalesce(origin->>'pricingCustomerId',origin->>'customerId',origin->>'customer_id')
        and source-'quotation_manual_unit_price'=keystock.quote_public_value_v50218(previous_source,true)-'quotation_manual_unit_price'
        and source<>previous_source
        and (prior->>'quoteItemId' is null or item->>'quoteItemId'=prior->>'quoteItemId') then
        previous_source:=previous_source-'quotation_manual_unit_price';
        if source ? 'quotation_manual_unit_price' then
          previous_source:=previous_source||jsonb_build_object('quotation_manual_unit_price',source->'quotation_manual_unit_price');
        end if;
        item:=jsonb_set(item,'{pricingSource}',previous_source,true);
      end if;
    end if;
    lines:=lines||jsonb_build_array(item-'costingRecord');
  end loop;
  return jsonb_set(document,'{items}',lines);
end $$;

-- Keep the installed implementations and run their existing access checks.
create table keystock.quote_rpc_baseline_v50218(
  original_oid oid primary key, function_name name not null, identity_args text not null,
  original_acl aclitem[] not null
);
alter table keystock.quote_rpc_baseline_v50218 enable row level security;
revoke all on keystock.quote_rpc_baseline_v50218 from public,anon,authenticated,service_role;

do $wrap$
declare target record; old_name text; arg_list text; body text; signature text; invoke text;
begin
  for target in
    select p.*, pg_get_function_identity_arguments(p.oid) identity_args,
      pg_get_function_arguments(p.oid) full_args, pg_get_function_result(p.oid) result
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and (p.proname='keysuite_history_document_v50087'
      or p.proname ~ '^keysuite_(list_quotations|save_quotation)_v[0-9]+$')
  loop
    old_name:=target.proname||'_raw_v50218';
    signature:=format('%I(%s)',target.proname,target.identity_args);
    select string_agg('$'||i,', ' order by i) into arg_list from generate_series(1,target.pronargs) i;
    if target.proname like 'keysuite_save_quotation_v%' then
      arg_list:=case when target.pronargs=2 then '$1, keystock.quote_restore_evidence_v50218($2)'
        when target.pronargs=1 then 'keystock.quote_restore_evidence_v50218($1)' else null end;
      if arg_list is null then raise exception 'Unrecognised save signature: %',signature; end if;
    end if;
    invoke:=format('keystock.%I(%s)',old_name,arg_list);
    if target.proname='keysuite_history_document_v50087' then
      body:=format('select jsonb_set(r,''{row_data}'',keystock.quote_public_document_v50218(r->''row_data'')) from (select %s r) q',invoke);
    elsif target.result='jsonb' or target.result='SETOF jsonb' then
      body:=format('select case when r ? ''saved'' then jsonb_set(r,''{saved}'',keystock.quote_public_document_v50218(r->''saved''))
        when r ? ''row_data'' then jsonb_set(r,''{row_data}'',keystock.quote_public_document_v50218(r->''row_data''))
        else keystock.quote_public_document_v50218(r) end from %s q(r)',invoke);
    elsif target.result='TABLE(row_data jsonb)' then
      body:=format('select keystock.quote_public_document_v50218(r.row_data) from %s r',invoke);
    elsif position('quote_data jsonb' in target.result)>0 then
      body:=format('select r.id,r.quotation_no,r.quotation_date,r.document_type,r.customer_id,r.customer_name,r.total,
        r.status,r.created_by_email,r.created_by_name,r.updated_by_email,
        keystock.quote_public_document_v50218(r.quote_data),r.created_at,r.updated_at from %s r',invoke);
    else
      raise exception 'Unrecognised quotation API contract: %',signature;
    end if;
    insert into keystock.quote_rpc_baseline_v50218 values
      (target.oid,target.proname,target.identity_args,coalesce(target.proacl,acldefault('f',target.proowner)));
    execute format('alter function public.%s rename to %I',signature,old_name);
    execute format('alter function public.%I(%s) set schema keystock',old_name,target.identity_args);
    execute format('create function public.%I(%s) returns %s language sql %s security definer set search_path='''' as %L',
      target.proname,target.full_args,target.result,case when target.provolatile='s' then 'stable' else 'volatile' end,body);
    execute format('revoke all on function public.%s from public,anon,authenticated,service_role',signature);
    if has_function_privilege('authenticated',target.oid,'EXECUTE') then
      execute format('grant execute on function public.%s to authenticated',signature);
    end if;
    if has_function_privilege('anon',target.oid,'EXECUTE') then
      execute format('grant execute on function public.%s to anon',signature);
    end if;
    if has_function_privilege('service_role',target.oid,'EXECUTE') then
      execute format('grant execute on function public.%s to service_role',signature);
    end if;
    execute format('revoke execute on function keystock.%I(%s) from public,anon,authenticated,service_role',old_name,target.identity_args);
  end loop;
end $wrap$;

create function public.keysuite_quote_item_cost_v50218(p_id text,p_no text,p_index integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare tenant text:=public.keysuite_current_company_id(); document jsonb; item jsonb; source jsonb; customer text; ref text;
begin
  if auth.uid() is null or public.keysuite_can_view_costing_breakdown_v50031() is not true
    or p_index is null or p_index<0 then raise exception 'Costing permission required' using errcode='42501'; end if;
  document:=keystock.keysuite_history_document_v50087_raw_v50218(tenant,p_id,p_no)->'row_data';
  item:=document->'items'->p_index;
  source:=keystock.quote_source_v50218(coalesce(item->'pricingSource',item->'pricing_source',item->'source'));
  ref:=coalesce(source->>'bhi_audit_ref',source->>'bsi_audit_ref');
  if ref is not null then
    source:=case when source ? 'bhi_audit_ref' then public.keysuite_bhi_quote_cost_v50215(ref::uuid)
      else public.keysuite_bsi_quote_cost_v50214(ref::uuid) end;
  elsif source ?| array['source_price','base_myr','fuel_comparison','assembly_items','available_candidates']
    or jsonb_typeof(item#>'{pumpsetData,bom}')='array' then
    customer:=coalesce(nullif(document->>'pricingCustomerId',''),document->>'customerId',document->>'customer_id');
    if keystock.quote_cost_scope_v50218(item,customer) is not true
      or (keystock.bsi_cost_has_stock(item) and keystock.bsi_can_stock_cost(tenant) is not true)
      then raise exception 'Costing permission required for this item' using errcode='42501'; end if;
  else
    return null;
  end if;
  return jsonb_build_object('item',jsonb_build_object('model',item->'model','description',item->'description',
    'unitPrice',item->'unitPrice','pricingSource',source,'pumpsetData',item->'pumpsetData'));
end $$;

revoke all on function keystock.quote_public_value_v50218(jsonb,boolean),keystock.quote_source_v50218(jsonb),
  keystock.quote_public_document_v50218(jsonb),keystock.quote_cost_scope_v50218(jsonb,text),
  keystock.quote_restore_evidence_v50218(jsonb),
  public.keysuite_quote_item_cost_v50218(text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.keysuite_quote_item_cost_v50218(text,text,integer) to authenticated;
notify pgrst,'reload schema';
commit;
