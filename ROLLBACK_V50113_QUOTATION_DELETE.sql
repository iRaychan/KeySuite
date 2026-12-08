begin;
drop function if exists public.keysuite_delete_quotation_v50113(text,text,text);
drop function if exists public.keysuite_history_has_quote_v50113(text,text,text);
drop index if exists public.ks_qh50113_logical_lookup;
drop index if exists public.ks_qh50113_running_lookup;
notify pgrst,'reload schema';
commit;
