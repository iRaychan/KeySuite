begin;

-- Before-use only. Preserve the expanded catalogue once any new option has
-- been used. Existing BSI adjustments and the original five rows stay intact.
lock table keystock.configurations, public.ks_quotations, public.ks_quotation_archive_v409,
  keystock.bsi_quote_cost_evidence, public.ks_bsi_seal_adjustments, public.ks_bsi_seals
  in share row exclusive mode;

do $$
declare
  added_codes constant text[] := array['CAR-CER-EPDM','CAR-CER-NBR','SIC-SIC-EPDM','TC-TC-EPDM','TC-TC-NBR'];
  code_pattern constant text := '"(CAR-CER-EPDM|CAR-CER-NBR|SIC-SIC-EPDM|TC-TC-EPDM|TC-TC-NBR)"';
begin
  if (select count(*) from public.ks_bsi_seals where code=any(added_codes) and not standard)<>5 then
    raise exception 'Cannot confirm the five added BSI seal combinations';
  end if;
  if exists(select 1 from public.ks_bsi_seal_adjustments where seal_code=any(added_codes))
    or exists(select 1 from keystock.configurations
      where upper(split_part(item_key,':',1))='BSI' and variant=any(added_codes))
    or exists(select 1 from keystock.bsi_quote_cost_evidence where variant=any(added_codes))
    or exists(select 1 from public.ks_quotations where quote_data::text ~ code_pattern)
    or exists(select 1 from public.ks_quotation_archive_v409 where quote_data::text ~ code_pattern) then
    raise exception 'The new BSI seal combinations are in use. Preserve the catalogue and its records.';
  end if;
  delete from public.ks_bsi_seals where code=any(added_codes);
end $$;

commit;
