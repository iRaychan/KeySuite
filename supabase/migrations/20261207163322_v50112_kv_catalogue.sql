-- KeySuite V5.01.12. Insert missing KV catalogue rows with existing price and rarity defaults.
begin;
insert into public.ks_products_kv (id, model, source_row, source_workbook) values
  ('KV:KV 20-30-1', 'KV 20-30-1', 282, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 20-40-1', 'KV 20-40-1', 284, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-10-1', 'KV 100-10-1', 340, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-10', 'KV 100-10', 341, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-20-2', 'KV 100-20-2', 342, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-20-1', 'KV 100-20-1', 343, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-20', 'KV 100-20', 344, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-30-1', 'KV 100-30-1', 345, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-30', 'KV 100-30', 346, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-40-1', 'KV 100-40-1', 347, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-40', 'KV 100-40', 348, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-50-1', 'KV 100-50-1', 349, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-50', 'KV 100-50', 350, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-60-1', 'KV 100-60-1', 351, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-60', 'KV 100-60', 352, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-70', 'KV 100-70', 353, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-80', 'KV 100-80', 354, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-90', 'KV 100-90', 355, '004 - KV 261208 - V1.6.xlsx'),
  ('KV:KV 100-100-1', 'KV 100-100-1', 356, '004 - KV 261208 - V1.6.xlsx')
on conflict do nothing;
commit;
