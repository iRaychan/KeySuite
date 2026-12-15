begin;
drop function public.keysuite_stock_reporting_v50205(text);
drop function keystock.reporting_v50205(text);
notify pgrst,'reload schema';
commit;
