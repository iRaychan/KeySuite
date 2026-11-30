begin;

alter table public.ks_app_settings
  add column if not exists b_usd_multiplier numeric,
  add column if not exists b_rmb_multiplier numeric,
  add column if not exists bcp_usd_multiplier numeric,
  add column if not exists bcp_rmb_multiplier numeric;

create table if not exists public.ks_products_bc (
  id text primary key,
  family text not null check (family in ('B','BCP')),
  model text not null unique,
  base_model text not null,
  phase text not null check (phase in ('1Ph','3Ph')),
  source_row integer not null,
  source_workbook text not null,
  price_myr numeric not null default 0 check (price_myr>=0 and price_myr<'Infinity'::numeric),
  price_usd numeric not null default 0 check (price_usd>=0 and price_usd<'Infinity'::numeric),
  price_rmb numeric not null default 0 check (price_rmb>=0 and price_rmb<'Infinity'::numeric),
  rarity_myr text not null default 'many' check (rarity_myr in ('many','common','rare','fixed')),
  rarity_usd text not null default 'many' check (rarity_usd in ('many','common','rare','fixed')),
  rarity_rmb text not null default 'many' check (rarity_rmb in ('many','common','rare','fixed')),
  active boolean not null default true,
  updated_at timestamptz not null default now(),
  unique (family,base_model,phase)
);
alter table public.ks_products_bc enable row level security;
revoke all on public.ks_products_bc from public,anon,authenticated;
grant select on public.ks_products_bc to authenticated;
grant update(price_myr,price_usd,price_rmb,rarity_myr,rarity_usd,rarity_rmb,updated_at)
  on public.ks_products_bc to authenticated;
drop policy if exists bc_active_read on public.ks_products_bc;
create policy bc_active_read on public.ks_products_bc for select to authenticated
  using (active and (select public.keysuite_has_access()) is true);
drop policy if exists bc_owner_update on public.ks_products_bc;
create policy bc_owner_update on public.ks_products_bc for update to authenticated
  using ((select public.keysuite_has_access()) is true and lower((select public.keysuite_current_role()))='owner')
  with check ((select public.keysuite_has_access()) is true and lower((select public.keysuite_current_role()))='owner');

-- Workbook rows are inserted with stable SKU IDs. Existing prices survive reapplication.
-- BEGIN GENERATED SEED
insert into public.ks_products_bc
  (id,family,model,base_model,phase,source_row,source_workbook,price_myr,rarity_myr)
values
  ('b:b210m','B','B210M','B210','1Ph',4,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b210t','B','B210T','B210','3Ph',4,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b215m','B','B215M','B215','1Ph',5,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b215t','B','B215T','B215','3Ph',5,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b220m','B','B220M','B220','1Ph',6,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b220t','B','B220T','B220','3Ph',6,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b230m','B','B230M','B230','1Ph',7,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b230t','B','B230T','B230','3Ph',7,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b240t','B','B240T','B240','3Ph',8,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b255t','B','B255T','B255','3Ph',9,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b275t','B','B275T','B275','3Ph',10,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b315m','B','B315M','B315','1Ph',11,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b315t','B','B315T','B315','3Ph',11,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b320m','B','B320M','B320','1Ph',12,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b320t','B','B320T','B320','3Ph',12,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b330m','B','B330M','B330','1Ph',13,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b330t','B','B330T','B330','3Ph',13,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b340t','B','B340T','B340','3Ph',14,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b355t','B','B355T','B355','3Ph',15,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b375t','B','B375T','B375','3Ph',16,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b3100t','B','B3100T','B3100','3Ph',17,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b430m','B','B430M','B430','1Ph',18,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b430t','B','B430T','B430','3Ph',18,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b440t','B','B440T','B440','3Ph',19,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b455t','B','B455T','B455','3Ph',20,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b475t','B','B475T','B475','3Ph',21,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b4100t','B','B4100T','B4100','3Ph',22,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b4125t','B','B4125T','B4125','3Ph',23,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b4150t','B','B4150T','B4150','3Ph',24,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b4200t','B','B4200T','B4200','3Ph',25,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('b:b4250t','B','B4250T','B4250','3Ph',26,'004 - B 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-125/7m','BCP','BCP 32-125/7M','BCP 32-125/7','1Ph',4,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-125/7t','BCP','BCP 32-125/7T','BCP 32-125/7','3Ph',4,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-125/11m','BCP','BCP 32-125/11M','BCP 32-125/11','1Ph',5,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-125/11t','BCP','BCP 32-125/11T','BCP 32-125/11','3Ph',5,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-160/15m','BCP','BCP 32-160/15M','BCP 32-160/15','1Ph',6,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-160/15t','BCP','BCP 32-160/15T','BCP 32-160/15','3Ph',6,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-160/22m','BCP','BCP 32-160/22M','BCP 32-160/22','1Ph',7,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-160/22t','BCP','BCP 32-160/22T','BCP 32-160/22','3Ph',7,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-160/30t','BCP','BCP 32-160/30T','BCP 32-160/30','3Ph',8,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-200/30t','BCP','BCP 32-200/30T','BCP 32-200/30','3Ph',9,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-200/40t','BCP','BCP 32-200/40T','BCP 32-200/40','3Ph',10,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/55t','BCP','BCP 32-250/55T','BCP 32-250/55','3Ph',11,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/75t','BCP','BCP 32-250/75T','BCP 32-250/75','3Ph',12,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/92t','BCP','BCP 32-250/92T','BCP 32-250/92','3Ph',13,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/110t','BCP','BCP 32-250/110T','BCP 32-250/110','3Ph',14,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/150t','BCP','BCP 32-250/150T','BCP 32-250/150','3Ph',15,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/55dt','BCP','BCP 32-250/55DT','BCP 32-250/55D','3Ph',16,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 32-250/75dt','BCP','BCP 32-250/75DT','BCP 32-250/75D','3Ph',17,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/11m','BCP','BCP 40-125/11M','BCP 40-125/11','1Ph',18,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/11t','BCP','BCP 40-125/11T','BCP 40-125/11','3Ph',18,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/15m','BCP','BCP 40-125/15M','BCP 40-125/15','1Ph',19,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/15t','BCP','BCP 40-125/15T','BCP 40-125/15','3Ph',19,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/22m','BCP','BCP 40-125/22M','BCP 40-125/22','1Ph',20,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-125/22t','BCP','BCP 40-125/22T','BCP 40-125/22','3Ph',20,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-160/30t','BCP','BCP 40-160/30T','BCP 40-160/30','3Ph',21,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-160/40t','BCP','BCP 40-160/40T','BCP 40-160/40','3Ph',22,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-200/55t','BCP','BCP 40-200/55T','BCP 40-200/55','3Ph',23,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-200/75t','BCP','BCP 40-200/75T','BCP 40-200/75','3Ph',24,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-250/92t','BCP','BCP 40-250/92T','BCP 40-250/92','3Ph',25,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-250/110t','BCP','BCP 40-250/110T','BCP 40-250/110','3Ph',26,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-250/150t','BCP','BCP 40-250/150T','BCP 40-250/150','3Ph',27,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 40-250/185t','BCP','BCP 40-250/185T','BCP 40-250/185','3Ph',28,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-125/22m','BCP','BCP 50-125/22M','BCP 50-125/22','1Ph',29,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-125/22t','BCP','BCP 50-125/22T','BCP 50-125/22','3Ph',29,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-125/30t','BCP','BCP 50-125/30T','BCP 50-125/30','3Ph',30,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-125/40t','BCP','BCP 50-125/40T','BCP 50-125/40','3Ph',31,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-160/55t','BCP','BCP 50-160/55T','BCP 50-160/55','3Ph',32,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-160/75t','BCP','BCP 50-160/75T','BCP 50-160/75','3Ph',33,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-200/92t','BCP','BCP 50-200/92T','BCP 50-200/92','3Ph',34,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-200/110t','BCP','BCP 50-200/110T','BCP 50-200/110','3Ph',35,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-200/150t','BCP','BCP 50-200/150T','BCP 50-200/150','3Ph',36,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-250/150t','BCP','BCP 50-250/150T','BCP 50-250/150','3Ph',37,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-250/185t','BCP','BCP 50-250/185T','BCP 50-250/185','3Ph',38,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 50-250/220t','BCP','BCP 50-250/220T','BCP 50-250/220','3Ph',39,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-125/40t','BCP','BCP 65-125/40T','BCP 65-125/40','3Ph',40,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-125/55t','BCP','BCP 65-125/55T','BCP 65-125/55','3Ph',41,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-125/75t','BCP','BCP 65-125/75T','BCP 65-125/75','3Ph',42,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-160/92t','BCP','BCP 65-160/92T','BCP 65-160/92','3Ph',43,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-160/110t','BCP','BCP 65-160/110T','BCP 65-160/110','3Ph',44,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-160/150t','BCP','BCP 65-160/150T','BCP 65-160/150','3Ph',45,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-200/150t','BCP','BCP 65-200/150T','BCP 65-200/150','3Ph',46,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-200/185t','BCP','BCP 65-200/185T','BCP 65-200/185','3Ph',47,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-200/220t','BCP','BCP 65-200/220T','BCP 65-200/220','3Ph',48,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-250/220t','BCP','BCP 65-250/220T','BCP 65-250/220','3Ph',49,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-250/300t','BCP','BCP 65-250/300T','BCP 65-250/300','3Ph',50,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-250/370t','BCP','BCP 65-250/370T','BCP 65-250/370','3Ph',51,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-315/450t','BCP','BCP 65-315/450T','BCP 65-315/450','3Ph',52,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-315/550t','BCP','BCP 65-315/550T','BCP 65-315/550','3Ph',53,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-315/750t','BCP','BCP 65-315/750T','BCP 65-315/750','3Ph',54,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 65-315/900t','BCP','BCP 65-315/900T','BCP 65-315/900','3Ph',55,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-125/40t','BCP','BCP 80-125/40T','BCP 80-125/40','3Ph',56,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-125/55t','BCP','BCP 80-125/55T','BCP 80-125/55','3Ph',57,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-125/75t','BCP','BCP 80-125/75T','BCP 80-125/75','3Ph',58,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-160/110t','BCP','BCP 80-160/110T','BCP 80-160/110','3Ph',59,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-160/150t','BCP','BCP 80-160/150T','BCP 80-160/150','3Ph',60,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-160/185t','BCP','BCP 80-160/185T','BCP 80-160/185','3Ph',61,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-160/220t','BCP','BCP 80-160/220T','BCP 80-160/220','3Ph',62,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-200/220t','BCP','BCP 80-200/220T','BCP 80-200/220','3Ph',63,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-200/300t','BCP','BCP 80-200/300T','BCP 80-200/300','3Ph',64,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-250/370t','BCP','BCP 80-250/370T','BCP 80-250/370','3Ph',65,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-250/450t','BCP','BCP 80-250/450T','BCP 80-250/450','3Ph',66,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-250/550t','BCP','BCP 80-250/550T','BCP 80-250/550','3Ph',67,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-315/450t','BCP','BCP 80-315/450T','BCP 80-315/450','3Ph',68,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-315/550t','BCP','BCP 80-315/550T','BCP 80-315/550','3Ph',69,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-315/750t','BCP','BCP 80-315/750T','BCP 80-315/750','3Ph',70,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 80-315/900t','BCP','BCP 80-315/900T','BCP 80-315/900','3Ph',71,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-160/150t','BCP','BCP 100-160/150T','BCP 100-160/150','3Ph',72,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-160/185t','BCP','BCP 100-160/185T','BCP 100-160/185','3Ph',73,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-160/220t','BCP','BCP 100-160/220T','BCP 100-160/220','3Ph',74,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-200/220t','BCP','BCP 100-200/220T','BCP 100-200/220','3Ph',75,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-200/300t','BCP','BCP 100-200/300T','BCP 100-200/300','3Ph',76,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-200/370t','BCP','BCP 100-200/370T','BCP 100-200/370','3Ph',77,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-250/450t','BCP','BCP 100-250/450T','BCP 100-250/450','3Ph',78,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-250/550t','BCP','BCP 100-250/550T','BCP 100-250/550','3Ph',79,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-250/750t','BCP','BCP 100-250/750T','BCP 100-250/750','3Ph',80,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-250/900t','BCP','BCP 100-250/900T','BCP 100-250/900','3Ph',81,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-315/750t','BCP','BCP 100-315/750T','BCP 100-315/750','3Ph',82,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-315/900t','BCP','BCP 100-315/900T','BCP 100-315/900','3Ph',83,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-315/1100t','BCP','BCP 100-315/1100T','BCP 100-315/1100','3Ph',84,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-315/1320t','BCP','BCP 100-315/1320T','BCP 100-315/1320','3Ph',85,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 100-315/1600t','BCP','BCP 100-315/1600T','BCP 100-315/1600','3Ph',86,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-200/450t','BCP','BCP 125-200/450T','BCP 125-200/450','3Ph',87,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-200/550t','BCP','BCP 125-200/550T','BCP 125-200/550','3Ph',88,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-200/750t','BCP','BCP 125-200/750T','BCP 125-200/750','3Ph',89,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-250/550t','BCP','BCP 125-250/550T','BCP 125-250/550','3Ph',90,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-250/750t','BCP','BCP 125-250/750T','BCP 125-250/750','3Ph',91,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp 125-250/900t','BCP','BCP 125-250/900T','BCP 125-250/900','3Ph',92,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-250/30t','BCP','BCP4 65-250/30T','BCP4 65-250/30','3Ph',93,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-250/40t','BCP','BCP4 65-250/40T','BCP4 65-250/40','3Ph',94,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-250/55t','BCP','BCP4 65-250/55T','BCP4 65-250/55','3Ph',95,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-315/40t','BCP','BCP4 65-315/40T','BCP4 65-315/40','3Ph',96,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-315/55t','BCP','BCP4 65-315/55T','BCP4 65-315/55','3Ph',97,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-315/75t','BCP','BCP4 65-315/75T','BCP4 65-315/75','3Ph',98,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-315/110t','BCP','BCP4 65-315/110T','BCP4 65-315/110','3Ph',99,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 65-315/150t','BCP','BCP4 65-315/150T','BCP4 65-315/150','3Ph',100,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-200/30t','BCP','BCP4 80-200/30T','BCP4 80-200/30','3Ph',101,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-200/40t','BCP','BCP4 80-200/40T','BCP4 80-200/40','3Ph',102,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-250/55t','BCP','BCP4 80-250/55T','BCP4 80-250/55','3Ph',103,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-250/75t','BCP','BCP4 80-250/75T','BCP4 80-250/75','3Ph',104,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-250/110t','BCP','BCP4 80-250/110T','BCP4 80-250/110','3Ph',105,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-315/55t','BCP','BCP4 80-315/55T','BCP4 80-315/55','3Ph',106,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-315/75t','BCP','BCP4 80-315/75T','BCP4 80-315/75','3Ph',107,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-315/110t','BCP','BCP4 80-315/110T','BCP4 80-315/110','3Ph',108,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-315/150t','BCP','BCP4 80-315/150T','BCP4 80-315/150','3Ph',109,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-400/185t','BCP','BCP4 80-400/185T','BCP4 80-400/185','3Ph',110,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-400/220t','BCP','BCP4 80-400/220T','BCP4 80-400/220','3Ph',111,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 80-400/300t','BCP','BCP4 80-400/300T','BCP4 80-400/300','3Ph',112,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-200/40t','BCP','BCP4 100-200/40T','BCP4 100-200/40','3Ph',113,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-200/55t','BCP','BCP4 100-200/55T','BCP4 100-200/55','3Ph',114,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-200/75t','BCP','BCP4 100-200/75T','BCP4 100-200/75','3Ph',115,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-250/55t','BCP','BCP4 100-250/55T','BCP4 100-250/55','3Ph',116,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-250/75t','BCP','BCP4 100-250/75T','BCP4 100-250/75','3Ph',117,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-250/110t','BCP','BCP4 100-250/110T','BCP4 100-250/110','3Ph',118,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-250/150t','BCP','BCP4 100-250/150T','BCP4 100-250/150','3Ph',119,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-315/150t','BCP','BCP4 100-315/150T','BCP4 100-315/150','3Ph',120,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-315/185t','BCP','BCP4 100-315/185T','BCP4 100-315/185','3Ph',121,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-315/220t','BCP','BCP4 100-315/220T','BCP4 100-315/220','3Ph',122,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-315/300t','BCP','BCP4 100-315/300T','BCP4 100-315/300','3Ph',123,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-400/300t','BCP','BCP4 100-400/300T','BCP4 100-400/300','3Ph',124,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-400/370t','BCP','BCP4 100-400/370T','BCP4 100-400/370','3Ph',125,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 100-400/450t','BCP','BCP4 100-400/450T','BCP4 100-400/450','3Ph',126,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-200/55t','BCP','BCP4 125-200/55T','BCP4 125-200/55','3Ph',127,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-200/75t','BCP','BCP4 125-200/75T','BCP4 125-200/75','3Ph',128,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-200/110t','BCP','BCP4 125-200/110T','BCP4 125-200/110','3Ph',129,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-250/75t','BCP','BCP4 125-250/75T','BCP4 125-250/75','3Ph',130,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-250/110t','BCP','BCP4 125-250/110T','BCP4 125-250/110','3Ph',131,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-250/150t','BCP','BCP4 125-250/150T','BCP4 125-250/150','3Ph',132,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-250/185t','BCP','BCP4 125-250/185T','BCP4 125-250/185','3Ph',133,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-315/185t','BCP','BCP4 125-315/185T','BCP4 125-315/185','3Ph',134,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-315/220t','BCP','BCP4 125-315/220T','BCP4 125-315/220','3Ph',135,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-315/300t','BCP','BCP4 125-315/300T','BCP4 125-315/300','3Ph',136,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 125-315/370t','BCP','BCP4 125-315/370T','BCP4 125-315/370','3Ph',137,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-200/110t','BCP','BCP4 150-200/110T','BCP4 150-200/110','3Ph',138,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-200/150t','BCP','BCP4 150-200/150T','BCP4 150-200/150','3Ph',139,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-200/185t','BCP','BCP4 150-200/185T','BCP4 150-200/185','3Ph',140,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-200/220t','BCP','BCP4 150-200/220T','BCP4 150-200/220','3Ph',141,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-250/150t','BCP','BCP4 150-250/150T','BCP4 150-250/150','3Ph',142,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-250/185t','BCP','BCP4 150-250/185T','BCP4 150-250/185','3Ph',143,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-250/220t','BCP','BCP4 150-250/220T','BCP4 150-250/220','3Ph',144,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-250/300t','BCP','BCP4 150-250/300T','BCP4 150-250/300','3Ph',145,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-315/370t','BCP','BCP4 150-315/370T','BCP4 150-315/370','3Ph',146,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-315/450t','BCP','BCP4 150-315/450T','BCP4 150-315/450','3Ph',147,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-315/550t','BCP','BCP4 150-315/550T','BCP4 150-315/550','3Ph',148,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-315/750t','BCP','BCP4 150-315/750T','BCP4 150-315/750','3Ph',149,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-400/550t','BCP','BCP4 150-400/550T','BCP4 150-400/550','3Ph',150,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-400/750t','BCP','BCP4 150-400/750T','BCP4 150-400/750','3Ph',151,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-400/900t','BCP','BCP4 150-400/900T','BCP4 150-400/900','3Ph',152,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-400/1100t','BCP','BCP4 150-400/1100T','BCP4 150-400/1100','3Ph',153,'004 - BCP 261130 - V1.0.xlsx',0,'many'),
  ('bcp:bcp4 150-400/1320t','BCP','BCP4 150-400/1320T','BCP4 150-400/1320','3Ph',154,'004 - BCP 261130 - V1.0.xlsx',0,'many')
on conflict (id) do nothing;
-- END GENERATED SEED

create or replace function public.keysuite_save_bc_prices_v50098(
  p_family text,p_base text,p_currency text,p_entries jsonb
) returns void language plpgsql security invoker set search_path='' as $$
declare expected integer; saved integer;
begin
  if auth.uid() is null or public.keysuite_has_access() is not true
     or lower(public.keysuite_current_role()) is distinct from 'owner' then
    raise exception 'Owner permission is required.' using errcode='42501';
  end if;
  if p_family is null or p_family not in ('B','BCP') or
     p_currency is null or p_currency not in ('USD','RMB','MYR') or
     jsonb_typeof(p_entries) is distinct from 'array' then raise exception 'Invalid series, currency or price entries.'; end if;
  select count(*) into expected from public.ks_products_bc
  where active and family=p_family and base_model=p_base;
  if expected not between 1 and 2 or jsonb_array_length(p_entries)<>expected or exists(
    select 1 from jsonb_to_recordset(p_entries) as x(id text,price numeric,rarity text)
    where id is null or price is null or price<0 or price>='Infinity'::numeric
       or rarity is null or rarity not in ('many','common','rare','fixed')
  ) then raise exception 'Provide valid prices for every available phase.'; end if;
  execute pg_catalog.format(
    'update public.ks_products_bc p set %I=x.price,%I=x.rarity,updated_at=now()
     from jsonb_to_recordset($1) x(id text,price numeric,rarity text)
     where p.active and p.family=$2 and p.base_model=$3 and p.id=x.id',
     'price_'||lower(p_currency),'rarity_'||lower(p_currency)
  ) using p_entries,p_family,p_base;
  get diagnostics saved = row_count;
  if saved<>expected then raise exception 'A phase is missing, duplicate or inactive.'; end if;
end $$;
revoke all on function public.keysuite_save_bc_prices_v50098(text,text,text,jsonb) from public,anon;
grant execute on function public.keysuite_save_bc_prices_v50098(text,text,text,jsonb) to authenticated;

do $$ begin
  if to_regprocedure('keystock.catalog_v50097()') is null then
    alter function keystock.catalog() rename to catalog_v50097;
  end if;
end $$;
create or replace function keystock.catalog() returns table(key text,family text,model text,brand text,choices jsonb)
language sql stable set search_path='' as $$
  select c.key,c.family,c.model,c.brand,c.choices from keystock.catalog_v50097() c
  union all
  select p.family||':'||p.id,p.family,p.model,'B.G.Reich',
    jsonb_build_array(jsonb_build_object('code',case p.phase when '1Ph' then 'M' else 'T' end,'label',p.phase))
  from public.ks_products_bc p where p.active
$$;
revoke all on function keystock.catalog() from public,anon,authenticated;

-- Preserve existing receipt configuration behavior and lock B/BCP phase to the SKU.
create or replace function keystock.receipt_configuration_v102(c text, k text, sels jsonb, requested_variant text) returns uuid
language plpgsql volatile set search_path='' as $$
declare source record; linked jsonb; chosen text; config uuid;
begin
  select * into source from keystock.catalog() where key=k;
  if not found or source.family not in ('ES','ISO','CHC_G1','CHC_G2','CR','KV','BSW','BSV','MOTOR','BGF','BFI','B','BCP') then
    raise exception 'Select a supported catalogue model';
  end if;
  insert into keystock.items(company_id,key,family,model,brand) values(c,k,source.family,source.model,source.brand)
    on conflict do nothing;
  perform keystock.validate_selections(c,k,sels);
  select jsonb_object_agg(g.id::text,sels->g.id::text) into linked
    from keystock.groups g where g.company_id=c and g.item_key=k and g.kind='linked' and not g.retired;
  if source.family in ('B','BCP') then
    chosen:=source.choices->0->>'code';
    if nullif(requested_variant,'') is not null and requested_variant<>chosen then
      raise exception 'Select the phase for this exact close-coupled pump SKU';
    end if;
  elsif linked is not null then
    select variant into chosen from keystock.mappings
      where company_id=c and item_key=k and selections=linked and not retired;
    if chosen is not null and not exists(select 1 from jsonb_array_elements(source.choices) v where v->>'code'=chosen) then
      chosen:=null;
    end if;
  elsif requested_variant<>'' then
    if not exists(select 1 from jsonb_array_elements(source.choices) v where v->>'code'=requested_variant) then
      raise exception 'Select an existing exact configuration';
    end if;
    chosen:=requested_variant;
  end if;
  insert into keystock.configurations(company_id,item_key,selections,variant)
    values(c,k,sels,coalesce(chosen,'')) on conflict do nothing;
  select id into strict config from keystock.configurations
    where company_id=c and item_key=k and selections=sels and variant=coalesce(chosen,'');
  return config;
end $$;

-- Extend the existing owner-only pricing settings with the two product families.
create or replace function keystock.category_rule_v50089(p_category_id text,p_product_code text,p_rule jsonb,p_name text default null)
returns void language plpgsql security definer set search_path='' as $$
declare rules jsonb; merged jsonb; f text;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true or lower(public.keysuite_current_role()) is distinct from 'owner' then raise exception 'Owner permission required'; end if;
 if p_product_code is null or p_product_code not in ('B','BASEPLATE','BCP','BFI','BGF','G','BSV','BSW','CHC_G1','CHC_G2','COUPLING','CR','ES','GWS','ISO','KEYPLC','KV','MANIFOLD','MOTOR') then raise exception 'Unknown product family'; end if;
 if jsonb_typeof(p_rule->'currencies') is distinct from 'array' or exists(select 1 from jsonb_array_elements_text(p_rule->'currencies') s where s is null or s not in ('USD','RMB','MYR','STOCK')) then raise exception 'Invalid sources'; end if;
 foreach f in array array['margin','normal','rare','trimming','transport'] loop
 if jsonb_typeof(p_rule->f) is distinct from 'number' or (p_rule->>f)::numeric<0 or (f in ('margin','normal','rare') and (p_rule->>f)::numeric>=1) then raise exception 'Invalid %',f; end if; end loop;
 foreach f in array array['useCommission','useSetDiscount','useFinalDiscount','useFuelCharge'] loop
 if jsonb_typeof(p_rule->f) is distinct from 'boolean' then raise exception 'Invalid %',f; end if; end loop;
 select coalesce(product_rules,'{}') into strict rules from public.ks_pricing_categories where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id()) and is_active is distinct from false for update;
 merged:=coalesce(rules->p_product_code,'{}')||p_rule;
 rules:=jsonb_set(rules,array[p_product_code],merged);
 if p_product_code='CHC_G2' then rules:=jsonb_set(rules,'{CHC}',coalesce(rules->'CHC','{}')||p_rule); end if;
 if p_name is not null then perform public.keysuite_rename_pricing_category(p_category_id,p_name); end if;
 if p_product_code='CHC_G2' then
  update public.ks_pricing_categories set product_rules=rules,chc_margin=(p_rule->>'margin')::numeric,transport=(p_rule->>'transport')::numeric where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id());
 else
  update public.ks_pricing_categories set product_rules=rules where id::text=p_category_id and (not (to_jsonb(ks_pricing_categories) ? 'company_id') or to_jsonb(ks_pricing_categories)->>'company_id'=public.keysuite_current_company_id());
 end if;
 if not found then raise exception 'Category could not be saved'; end if;
end $$;

create or replace function keysuite_g_private.save_multiplier(
  p_product_code text, p_currency text, p_multiplier numeric
) returns table(usd_multiplier numeric, rmb_multiplier numeric)
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not exists (
    select 1 from public.ks_user_access u
    where lower(u.email) = lower(auth.jwt()->>'email')
      and lower(u.role) = 'owner' and coalesce(u.active, true)
  ) then
    raise exception 'Owner permission is required.' using errcode = '42501';
  end if;
  if p_product_code not in ('B','BCP','BGF','G') or p_product_code is null
     or p_currency not in ('USD','RMB') or p_currency is null
     or p_multiplier is null or p_multiplier <= 0
     or p_multiplier::text in ('NaN','Infinity','-Infinity') then
    raise exception 'Invalid series, currency or multiplier.';
  end if;
  return query execute pg_catalog.format(
    'update public.ks_app_settings set %I=$1 where id=''default'' returning %I,%I',
    lower(p_product_code || '_' || p_currency || '_multiplier'),
    lower(p_product_code || '_usd_multiplier'), lower(p_product_code || '_rmb_multiplier')
  ) using p_multiplier;
  if not found then raise exception 'KeySuite application settings were not found.'; end if;
end;
$$;


-- B/BCP stock cost uses the most expensive batch with remaining eligible units.
create or replace function keystock.quotation_costs_v50088() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare tenant text:=public.keysuite_current_company_id(); result jsonb;
begin
 if auth.uid() is null or public.keysuite_has_access() is not true or nullif(tenant,'') is null
 or (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock')::boolean is not true
 or (keystock.ledger_permissions(tenant,lower(public.keysuite_current_role()))->>'view_stock_cost')::boolean is not true
 or coalesce(public.keysuite_permission_level('view_costing_breakdown'),'none')='none'
 then return '[]'; end if;
 select coalesce(jsonb_agg(to_jsonb(cost_row)),'[]') into result from (
 select cfg.item_key,i.model,i.brand,cfg.id,cfg.variant,
 not exists(select 1 from jsonb_object_keys(cfg.selections) s where not exists
 (select 1 from keystock.groups g where g.company_id=tenant and g.id::text=s and g.kind='linked')) as variant_only,
 max(l.unit_cost_myr) filter (where i.family not in ('B','BCP') or available.quantity>0) as cost,
 sum(available.quantity) as available
 from keystock.positions p join keystock.lots l on (l.company_id,l.id)=(p.company_id,p.lot_id)
 join keystock.configurations cfg on (cfg.company_id,cfg.id)=(p.company_id,p.configuration_id)
 join keystock.items i on (i.company_id,i.key)=(cfg.company_id,cfg.item_key)
 cross join lateral (select p.quantity-coalesce((select sum(a.remaining) from keystock.allocations a
   where a.company_id=tenant and a.position_id=p.id),0) as quantity) available
 where p.company_id=tenant and p.quantity>0 and not i.independent and keystock.allowed_family(i.family)
 group by cfg.company_id,cfg.id,cfg.item_key,cfg.variant,cfg.selections,i.brand,i.model
 ) cost_row;
 return result;
end $$;
notify pgrst,'reload schema';
commit;
