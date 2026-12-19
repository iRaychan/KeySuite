-- Export model_stock_codes first if assigned codes need to survive rollback.
begin;
drop function public.keysuite_stock_codes_v50212(jsonb);
drop table keystock.model_stock_codes;
commit;
