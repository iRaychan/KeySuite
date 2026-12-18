begin;
drop function if exists public.keysuite_quick_stock_v50210(text[]);
notify pgrst,'reload schema';
commit;
