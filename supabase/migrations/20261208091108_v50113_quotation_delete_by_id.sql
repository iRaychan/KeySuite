begin;

-- The history projection has one row per stored document. Its trigger removes the
-- corresponding row in the same transaction as the document deletion.
create index if not exists ks_qh50113_logical_lookup
  on public.ks_quotation_history_v50087(company_id,logical_id,reference_key);

create index if not exists ks_qh50113_running_lookup
  on public.ks_quotation_history_v50087(company_id,
    ((regexp_match(reference_key,'^[A-Z0-9]{1,8}[/-]([0-9]{2})[0-9]{2}[/-]([0-9]{1,4})(?:-R[0-9]+|-V[0-9]+|[[:space:]]*[(]R[0-9]+[)])?$'))[1]),
    (((regexp_match(reference_key,'^[A-Z0-9]{1,8}[/-]([0-9]{2})[0-9]{2}[/-]([0-9]{1,4})(?:-R[0-9]+|-V[0-9]+|[[:space:]]*[(]R[0-9]+[)])?$'))[2])::integer));

create function public.keysuite_history_has_quote_v50113(p_company_id text,p_id text,p_no text)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  access_level text:=public.keysuite_history_company_v50087(p_company_id);
begin
  if coalesce(access_level,'none') not in ('own','full') then
    raise exception 'Quotation access is not permitted.';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('keysuite-quotation-id:'||p_company_id||':'||p_id));
  return exists (
    select 1 from public.ks_quotation_history_v50087 h
    where h.company_id=p_company_id and h.logical_id=p_id and h.reference_key=upper(trim(p_no))
      and (access_level='full' or h.creator_email=public.keysuite_current_email())
  );
end;
$$;

create function public.keysuite_delete_quotation_v50113(p_company_id text,p_id text,p_no text)
returns integer language plpgsql security definer set search_path='' as $$
declare
  access_level text:=public.keysuite_history_company_v50087(p_company_id);
  email_key text:=public.keysuite_current_email();
  user_role text;
  reference text:=upper(trim(p_no));
  reference_pattern constant text:='^[A-Z0-9]{1,8}[/-]([0-9]{2})[0-9]{2}[/-]([0-9]{1,4})(?:-R[0-9]+|-V[0-9]+|[[:space:]]*[(]R[0-9]+[)])?$';
  number_parts text[];
  target record;
  deleted_count integer:=0;
  affected integer;
begin
  if coalesce(access_level,'none') not in ('own','full') or coalesce(trim(p_id),'')='' or coalesce(reference,'')='' then
    raise exception 'Quotation access and a complete quotation identity are required.';
  end if;
  select lower(trim(a.role)) into user_role from public.ks_user_access a
    where lower(trim(a.email))=email_key and a.company_id::text=p_company_id and coalesce(a.active,true)
    limit 1;
  if user_role is null or (user_role<>'owner' and not exists(
    select 1 from public.ks_role_permissions r where r.company_id::text=p_company_id
      and lower(trim(r.role))=user_role and lower(trim(r.permissions->>'delete_quotation_history'))='full'
  )) then
    raise exception 'Your role is not allowed to delete quotation history.';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('keysuite-quotation-id:'||p_company_id||':'||p_id));
  number_parts:=regexp_match(reference,reference_pattern);
  if user_role='owner' and number_parts is not null then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('keysuite-quotation:'||p_company_id||':'||(2000+number_parts[1]::integer)::text));
  end if;
  for target in
    select h.source,h.storage_id from public.ks_quotation_history_v50087 h
    where h.company_id=p_company_id and h.logical_id=p_id and h.reference_key=reference
      and (access_level='full' or h.creator_email=email_key)
    order by h.source,h.storage_id
  loop
    if target.source='archive' then
      delete from public.ks_quotation_archive_v409 a where a.company_id=p_company_id and a.logical_id=target.storage_id;
    elsif target.source='current' then
      delete from public.ks_quotations q where q.company_id=p_company_id and q.id=target.storage_id;
    else
      raise exception 'Unknown quotation storage source.';
    end if;
    get diagnostics affected=row_count;
    if affected<>1 then raise exception 'Quotation history is out of sync.'; end if;
    deleted_count:=deleted_count+affected;
  end loop;

  if user_role='owner' and deleted_count>0 and number_parts is not null and not exists(
    select 1 from public.ks_quotation_history_v50087 h
    where h.company_id=p_company_id
      and (regexp_match(h.reference_key,reference_pattern))[1]=number_parts[1]
      and ((regexp_match(h.reference_key,reference_pattern))[2])::integer=number_parts[2]::integer
  ) then
    insert into public.ks_quotation_reuse_pool_v50004(
      company_id,calendar_year,running_number,original_reference,deletion_logical_id,
      deleted_by_email,deleted_at,status,allocated_reference,allocated_logical_id,allocated_by_email,allocated_at
    ) values(p_company_id,2000+number_parts[1]::integer,number_parts[2]::integer,reference,p_id,
      email_key,now(),'available','','','',null)
    on conflict (company_id,calendar_year,running_number) do update set
      original_reference=excluded.original_reference,deletion_logical_id=excluded.deletion_logical_id,
      deleted_by_email=excluded.deleted_by_email,deleted_at=excluded.deleted_at,
      status='available',allocated_reference='',allocated_logical_id='',allocated_by_email='',allocated_at=null;
  end if;
  return deleted_count;
end;
$$;

revoke all on function public.keysuite_delete_quotation_v50113(text,text,text),
  public.keysuite_history_has_quote_v50113(text,text,text) from public,anon;
grant execute on function public.keysuite_delete_quotation_v50113(text,text,text),
  public.keysuite_history_has_quote_v50113(text,text,text) to authenticated;
notify pgrst,'reload schema';
commit;
