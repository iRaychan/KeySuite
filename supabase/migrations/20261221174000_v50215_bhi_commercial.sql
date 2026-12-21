begin;

-- Extend the installed Option A rules only where BHI needs its own series key.
create table keystock.bhi_commercial_function_baseline (
  signature text primary key,
  original_ddl text not null,
  installed_ddl text not null,
  installed_acl aclitem[],
  installed_owner oid not null
);
alter table keystock.bhi_commercial_function_baseline enable row level security;
revoke all on keystock.bhi_commercial_function_baseline from public,anon,authenticated;

do $$
declare target record; fn oid; original text;
begin
  for target in select * from (values
    ('keystock.category_rule_v50089(text,text,jsonb,text)', $old$'BGJ','BSI',$old$, $new$'BHI','BGJ','BSI',$new$),
    ('keysuite_staff.account_price_keys(text,uuid)', $old$'BGJ','BSI','BSV'$old$, $new$'BHI','BGJ','BSI','BSV'$new$),
    ('keystock.quotation_costs_v50088()',
      $old$and keystock.allowed_family(i.family) and (i.family<>'BSI' or keystock.bsi_in_scope())$old$,
      $new$and keystock.allowed_family(i.family) and (i.family<>'BSI' or keystock.bsi_in_scope()) and (i.family<>'BHI' or keystock.bhi_in_scope())$new$),
    ('keysuite_staff.customer_price_access(text,text)',
      $old$when right(p_key,4)='|BSI' and$old$,
      $new$when (right(p_key,4)='|BSI' or right(p_key,4)='|BHI') and$new$)
  ) patch(signature,anchor,replacement)
  loop
    fn:=to_regprocedure(target.signature);
    original:=pg_get_functiondef(fn);
    if original is null or length(original)-length(replace(original,target.anchor,''))<>length(target.anchor)
      or not exists (
        select 1 from keystock.bsi_function_baseline b join pg_proc p on p.oid=fn
        where b.signature=target.signature and b.installed_ddl=original
          and b.installed_owner=p.proowner and b.installed_acl is not distinct from p.proacl
      ) then raise exception 'Unexpected Option A commercial function: %',target.signature; end if;
    execute replace(original,target.anchor,target.replacement);
    insert into keystock.bhi_commercial_function_baseline
      select target.signature,original,pg_get_functiondef(oid),proacl,proowner from pg_proc where oid=fn;
  end loop;
end $$;

create table keystock.bhi_quote_cost_evidence (
  id uuid primary key default gen_random_uuid(),
  company_id text not null,
  quote_id text not null,
  quote_no text not null,
  customer_id text not null,
  sku_id text not null references public.ks_bhi_skus(id),
  variant text not null references public.ks_bhi_seals(code),
  source jsonb not null,
  source_digest text generated always as (md5(source::text)) stored,
  unique(company_id,quote_id,quote_no,customer_id,sku_id,variant,source_digest)
);
alter table keystock.bhi_quote_cost_evidence enable row level security;
revoke all on keystock.bhi_quote_cost_evidence from public,anon,authenticated;

create function keystock.bhi_quote_item(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select upper(coalesce(item->>'productFamily',item->>'product_family',''))='BHI'
    or upper(coalesce(keystock.bsi_source(item)->>'product_family',''))='BHI'
    or coalesce(keystock.bsi_source(item)->>'product_id','')~*'^bhi-'
    or coalesce(item->>'model','')~*'(^|[[:space:]])BHI[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
    or coalesce(item->>'description','')~*'Pump Model:[[:space:]]*BHI[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
$$;

-- Also detect BHI in nested legacy payloads and in string-encoded pricing sources.
create function keystock.bhi_mentions(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select coalesce(item::text,'')~*'(^|[^[:alnum:]])BHI[[:space:]]*[-:]?[[:space:]]*[0-9]+-[0-9]'
    or replace(coalesce(item::text,''),chr(92),'')~*'"(product_family|productFamily|family)"[[:space:]]*:[[:space:]]*"BHI"'
    or coalesce(item::text,'')~*'(^|[^[:alnum:]])BHI:bhi'
$$;

-- Distinguish a commercial BHI identity from a free-text reference in an
-- unrelated item or quotation note.
create function keystock.bhi_nested_item(item jsonb) returns boolean
language sql immutable set search_path='' as $$
  select replace(coalesce(item::text,''),chr(92),'')
    ~* '"(product_family|productFamily|family)"[[:space:]]*:[[:space:]]*"BHI"'
    or replace(coalesce(item::text,''),chr(92),'')
    ~* '"(product_id|stockProductId)"[[:space:]]*:[[:space:]]*"bhi-[0-9]'
$$;

create function keystock.bhi_document_has_item(doc jsonb) returns boolean
language sql immutable set search_path='' as $$
  select exists(select 1 from jsonb_array_elements(
    case when jsonb_typeof(doc->'items')='array' then doc->'items' else '[]'::jsonb end) i
    where keystock.bhi_quote_item(i) or keystock.bhi_nested_item(i))
$$;

create function keystock.bhi_can_quote(tenant text,customer text,brand text) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null
    and tenant=public.keysuite_current_company_id()
    and nullif(customer,'') is not null
    and (select keystock.bhi_in_scope())
    and (select public.keysuite_can_view_costing_breakdown_v50031())
    and (select public.keysuite_permission_level_textid_v40401('create_quotations'))='full'
    and exists(select 1 from public.ks_oem_brands b where b.company_id::text=tenant
      and b.id::text=brand and coalesce(b.active,true) and lower(trim(b.brand_name))='b.g.reich')
    and keysuite_staff.customer_price_access(customer,brand||'|BHI')
$$;

-- Keep only the public commercial fields of a BHI item in all quotation payloads.
-- Nested BHI in an Assembly payload is outside this product's commercial workflows.
create function keystock.bhi_public_item(item jsonb) returns jsonb
language sql immutable set search_path='' as $$
 with source as (select keystock.bsi_source(item) s)
 select coalesce((select jsonb_object_agg(key,value) from jsonb_each(item)
   where key in ('quoteItemId','model','description','quantity','qty','unitPrice','unit','brand','brandId',
     'printAsSet','displayHeader','itemHeader','modelManuallyEdited','descriptionManuallyEdited','internalRemark','deliverySettings')
     and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb)
   || case when jsonb_typeof(item->'deliverySettings')='object' then
        jsonb_build_object('deliverySettings',coalesce(
          (select jsonb_object_agg(key,value) from jsonb_each(item->'deliverySettings')
           where key in ('show','option','manual','month','year','custom','partialQuantity','partialManual',
             'balance','balanceMonth','balanceYear','balanceCustom','fabrication','duration','durationUnit')
             and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb))
      else '{}'::jsonb end
   || jsonb_build_object('productFamily','BHI','pricingSource',
      coalesce((select jsonb_object_agg(key,value) from jsonb_each(s) where key in
       ('product_id','variant','pump_material','motor_phase','seal_faces','seal_elastomer','v391_brand_id',
        'bhi_audit_ref','manual_override','quotation_manual_unit_price')
       and jsonb_typeof(value) in ('string','number','boolean','null')),'{}'::jsonb)
        || jsonb_build_object('product_family','BHI','v41413_price_group_code','BHI'))
 from source
$$;

create function keystock.bhi_commercial_lines(doc jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select coalesce(jsonb_agg(
   (keystock.bhi_public_item(x.item)-'quoteItemId'-'quantity'-'qty'-'modelManuallyEdited'-'descriptionManuallyEdited'-'internalRemark')
   || jsonb_build_object('qty',coalesce(x.item->'qty',x.item->'quantity'))
   order by x.n),'[]'::jsonb)
 from jsonb_array_elements(coalesce(doc->'items','[]'::jsonb)) with ordinality x(item,n)
 where keystock.bhi_quote_item(x.item)
$$;

-- Resolve only a reference present in a quotation the signed-in caller may read.
create function keystock.bhi_visible_evidence(ref uuid) returns keystock.bhi_quote_cost_evidence
language plpgsql stable security definer set search_path='' as $$
declare r keystock.bhi_quote_cost_evidence; document jsonb;
begin
  select * into strict r from keystock.bhi_quote_cost_evidence
    where id=ref and company_id=public.keysuite_current_company_id();
  document:=public.keysuite_history_document_v50087(r.company_id,r.quote_id,r.quote_no)->'row_data';
  if not exists(select 1 from jsonb_array_elements(coalesce(document->'items','[]')) x
    where keystock.bhi_quote_item(x) and keystock.bsi_source(x)->>'bhi_audit_ref'=ref::text)
    then raise exception 'BHI quotation audit reference is unavailable' using errcode='42501'; end if;
  return r;
exception when no_data_found then
  raise exception 'BHI quotation audit reference is unavailable' using errcode='42501';
end $$;

create function public.keysuite_bhi_quote_cost_v50215(p_reference uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r keystock.bhi_quote_cost_evidence;
begin
  if auth.uid() is null or keystock.bhi_in_scope() is not true or public.keysuite_can_view_costing_breakdown_v50031() is not true
    then raise exception 'BHI Costing permission required' using errcode='42501'; end if;
  r:=keystock.bhi_visible_evidence(p_reference);
  if keysuite_staff.customer_price_access(r.customer_id,(r.source->>'v391_brand_id')||'|BHI') is not true
    or (keystock.bsi_cost_has_stock(r.source) and keystock.bsi_can_stock_cost(r.company_id) is not true)
    then raise exception 'BHI Costing permission required' using errcode='42501'; end if;
  return r.source;
end $$;
revoke all on function public.keysuite_bhi_quote_cost_v50215(uuid) from public,anon,authenticated,service_role;
grant execute on function public.keysuite_bhi_quote_cost_v50215(uuid) to authenticated;

create function keystock.bhi_quote_guard() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  previous jsonb:='{}'; doc jsonb:=new.quote_data; old_lines jsonb; new_lines jsonb;
  item jsonb; item_source jsonb; safe jsonb; output jsonb:='[]'; prior keystock.bhi_quote_cost_evidence;
  actor_customer text; target_quote text; ref uuid; is_archive boolean; previous_creator text;
  subtotal numeric; sst numeric; discount numeric;
begin
  is_archive:=tg_table_name='ks_quotation_archive_v409';
  if is_archive then
    target_quote:=new.logical_id;
    if tg_op='INSERT' then
      select q.quote_data,q.created_by_email into previous,previous_creator from public.ks_quotation_archive_v409 q
        where q.company_id=new.company_id and q.logical_id=target_quote
          and keystock.bhi_document_has_item(q.quote_data) for update;
      previous:=coalesce(previous,'{}'::jsonb);
    else
      previous:=old.quote_data;
      previous_creator:=old.created_by_email;
    end if;
  else
    target_quote:=new.id;
    if tg_op='UPDATE' then previous:=old.quote_data; end if;
  end if;
  if not keystock.bhi_document_has_item(doc) and not keystock.bhi_document_has_item(previous) then return new; end if;
  if not is_archive then
    -- The legacy store may mirror a canonical archive row. It may never write
    -- new BHI commercial data or raw costing information by itself.
    if not exists(select 1 from public.ks_quotation_archive_v409 q where q.company_id=new.company_id
      and q.logical_id=target_quote and q.quotation_no=new.quotation_no
      and q.quote_data->'items'=doc->'items'
      and q.quote_data->'adjustments' is not distinct from doc->'adjustments'
      and q.quote_data->>'customerId' is not distinct from doc->>'customerId'
      and nullif(trim(doc->>'customerId'),'') is not distinct from new.customer_id
      and q.quote_data->>'pricingCustomerId' is not distinct from doc->>'pricingCustomerId')
      then raise exception 'Save BHI through the canonical quotation writer' using errcode='42501'; end if;
    return new;
  end if;
  old_lines:=keystock.bhi_commercial_lines(previous);
  new_lines:=keystock.bhi_commercial_lines(doc);
  if old_lines<>'[]' or new_lines<>'[]' then
    if public.keysuite_permission_level_textid_v40401('create_quotations') is distinct from 'full'
      then raise exception 'BHI quotations require Quotation authority' using errcode='42501'; end if;
    if previous_creator is not null and lower(trim(previous_creator))<>lower(trim(coalesce(auth.jwt()->>'email','')))
      and coalesce(public.keysuite_permission_level('view_quotations'),'none') not in ('full','all')
      then raise exception 'You may update only your own quotations' using errcode='42501'; end if;
  end if;
  actor_customer:=nullif(doc->>'customerId','');
  if new_lines<>'[]' and (actor_customer is null
    or coalesce(nullif(doc->>'pricingCustomerId',''),actor_customer)<>actor_customer)
    then raise exception 'BHI quotation customer does not match the pricing customer' using errcode='42501'; end if;
  if (old_lines<>'[]' or new_lines<>'[]') and (
       old_lines is distinct from new_lines
       or previous->'adjustments' is distinct from doc->'adjustments'
       or previous->>'pricingCustomerId' is distinct from doc->>'pricingCustomerId'
       or previous->>'customerId' is distinct from doc->>'customerId'
       or (tg_op='UPDATE' and
         (new.company_id is distinct from old.company_id or new.logical_id is distinct from old.logical_id
           or new.quotation_no is distinct from old.quotation_no))
     ) then
    for safe in select value from jsonb_array_elements(old_lines||new_lines) loop
      item_source:=keystock.bsi_source(safe);
      if keystock.bhi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
        then raise exception 'BHI quotations require Costing, Quotation and customer pricing authority' using errcode='42501'; end if;
    end loop;
  end if;
  -- A mixed quote may change through an unrelated line. Check that a caller
  -- without Costing cannot overwrite its total independently of those lines.
  if new_lines<>'[]' and previous->'total' is distinct from doc->'total'
    and public.keysuite_can_view_costing_breakdown_v50031() is not true then
    select round(coalesce(sum(coalesce((x->>'qty')::numeric,(x->>'quantity')::numeric,0)
      * coalesce((x->>'unitPrice')::numeric,0)),0),2) into subtotal
    from jsonb_array_elements(doc->'items') x;
    sst:=round(subtotal*coalesce((doc#>>'{adjustments,sstPercent}')::numeric,0)/100,2);
    discount:=coalesce((doc#>>'{adjustments,discountValue}')::numeric,0);
    if doc#>>'{adjustments,discountMode}' is distinct from 'RM' then discount:=subtotal*discount/100; end if;
    if (doc->>'total')::numeric is distinct from subtotal+sst-round(discount,2)
      then raise exception 'Quotation total does not match the commercial lines' using errcode='23514'; end if;
  end if;

  for item in select value from jsonb_array_elements(coalesce(doc->'items','[]'::jsonb)) loop
    if not keystock.bhi_quote_item(item) then
      if keystock.bhi_nested_item(item) then raise exception 'Use the standalone BHI quotation item' using errcode='23514'; end if;
      output:=output||jsonb_build_array(item);
      continue;
    end if;
    item_source:=keystock.bsi_source(item);
    safe:=keystock.bhi_public_item(item);
    -- Reject alternate encodings or nested snapshot containers instead of silently losing evidence.
    if item_source='{}' or item_source ? 'assembly_items' then
      raise exception 'A BHI catalogue SKU and standalone pricing selection are required' using errcode='23514';
    end if;
    if not exists(select 1 from public.ks_bhi_skus p where p.id=item_source->>'product_id'
      and p.material=item_source->>'pump_material' and p.phase=item_source->>'motor_phase')
      or not exists(select 1 from public.ks_bhi_seals s where s.code=item_source->>'variant'
        and s.face=item_source->>'seal_faces' and s.elastomer=item_source->>'seal_elastomer')
      then raise exception 'Invalid BHI quotation configuration' using errcode='23514'; end if;

    if item_source is distinct from safe->'pricingSource' then
      if keystock.bhi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
        or (keystock.bsi_cost_has_stock(item_source) and keystock.bsi_can_stock_cost(new.company_id) is not true)
        then raise exception 'BHI costing evidence requires the applicable permissions' using errcode='42501'; end if;
      insert into keystock.bhi_quote_cost_evidence(company_id,quote_id,quote_no,customer_id,sku_id,variant,source)
      values(new.company_id,target_quote,new.quotation_no,actor_customer,item_source->>'product_id',item_source->>'variant',item_source-'bhi_audit_ref')
      on conflict do nothing returning id into ref;
      if ref is null then
        select id into strict ref from keystock.bhi_quote_cost_evidence e where
          e.company_id=new.company_id and e.quote_id=target_quote and e.quote_no=new.quotation_no
          and e.customer_id=actor_customer and e.sku_id=item_source->>'product_id' and e.variant=item_source->>'variant'
          and e.source=item_source-'bhi_audit_ref';
      end if;
      safe:=jsonb_set(safe,'{pricingSource,bhi_audit_ref}',to_jsonb(ref));
    elsif item_source ? 'bhi_audit_ref' then
      ref:=(item_source->>'bhi_audit_ref')::uuid;
      if not exists(select 1 from keystock.bhi_quote_cost_evidence e where
        e.id=ref and e.company_id=new.company_id and e.quote_id=target_quote
        and e.quote_no=new.quotation_no and e.customer_id=actor_customer
        and e.sku_id=item_source->>'product_id' and e.variant=item_source->>'variant') then
        if keystock.bhi_can_quote(new.company_id,actor_customer,item_source->>'v391_brand_id') is not true
          then raise exception 'BHI costing reference cannot be carried to this quotation' using errcode='42501'; end if;
        prior:=keystock.bhi_visible_evidence(ref);
        if prior.customer_id<>actor_customer or prior.sku_id<>item_source->>'product_id'
          or prior.variant<>item_source->>'variant'
          or (keystock.bsi_cost_has_stock(prior.source) and keystock.bsi_can_stock_cost(new.company_id) is not true)
          then raise exception 'Reprice the BHI item for this quotation' using errcode='42501'; end if;
        insert into keystock.bhi_quote_cost_evidence(company_id,quote_id,quote_no,customer_id,sku_id,variant,source)
        values(new.company_id,target_quote,new.quotation_no,actor_customer,prior.sku_id,prior.variant,prior.source)
        on conflict do nothing returning id into ref;
        if ref is null then
          select id into strict ref from keystock.bhi_quote_cost_evidence e where
            e.company_id=new.company_id and e.quote_id=target_quote and e.quote_no=new.quotation_no
            and e.customer_id=actor_customer and e.sku_id=prior.sku_id and e.variant=prior.variant and e.source=prior.source;
        end if;
        safe:=jsonb_set(safe,'{pricingSource,bhi_audit_ref}',to_jsonb(ref));
      end if;
    elsif not coalesce(item_source->>'manual_override'='true',false) then
      raise exception 'Reprice the BHI item before saving' using errcode='23514';
    end if;
    output:=output||jsonb_build_array(safe);
  end loop;
  new.quote_data:=jsonb_set(doc,'{items}',output,true);
  return new;
end $$;

revoke all on function keystock.bhi_quote_item(jsonb),keystock.bhi_mentions(jsonb),
  keystock.bhi_can_quote(text,text,text),
  keystock.bhi_public_item(jsonb),keystock.bhi_commercial_lines(jsonb),keystock.bhi_visible_evidence(uuid),
  keystock.bhi_nested_item(jsonb),keystock.bhi_document_has_item(jsonb),
  keystock.bhi_quote_guard() from public,anon,authenticated;

-- Fail closed if an environment already used the superseded draft.
do $$ begin
  if exists(select 1 from public.ks_quotations where keystock.bhi_mentions(quote_data))
    or exists(select 1 from public.ks_quotation_archive_v409 where keystock.bhi_mentions(quote_data))
  then raise exception 'Existing BHI quotations require a reviewed evidence migration first'; end if;
end $$;
create trigger bhi_quote_guard before insert or update of quote_data,customer_id,company_id,id,quotation_no
on public.ks_quotations for each row execute function keystock.bhi_quote_guard();
create trigger bhi_quote_archive_guard before insert or update of quote_data,company_id,logical_id,quotation_no
on public.ks_quotation_archive_v409 for each row execute function keystock.bhi_quote_guard();

notify pgrst,'reload schema';
commit;
