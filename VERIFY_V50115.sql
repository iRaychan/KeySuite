-- V5.01.15 read-only verification. Run with authorized DBA access in isolated staging.
-- BEFORE and AFTER: record exact outputs; compare while stock writes remain disabled.
begin transaction read only;
select 'ES models' as check_name, count(*) as row_count from public.ks_products_es
union all select 'lots',count(*) from keystock.lots
union all select 'positions',count(*) from keystock.positions
union all select 'opening source records',count(*) from keystock.opening_balances
union all select 'stock events',count(*) from keystock.stock_events
union all select 'serial units',count(*) from keystock.serial_units
union all select 'reservations',count(*) from keystock.reservations
union all select 'allocations',count(*) from keystock.allocations
union all select 'incomplete units',count(*) from keystock.incomplete_units_v105
union all select 'missing components',count(*) from keystock.missing_components_v105;
select company_id, count(*) as positions,sum(quantity) as complete_quantity
from keystock.positions group by company_id order by company_id;
select company_id,count(*) as open_incomplete_units
from keystock.incomplete_units_v105 where closed_at is null group by company_id order by company_id;
-- Export the old exact variant entries BEFORE and AFTER; the two new entries are excluded.
select p.id,jsonb_agg(v.value order by v.ordinality) as prior_variants
from public.ks_products_es p cross join lateral jsonb_array_elements(p.variants) with ordinality v
where v.value->>'material' not in ('CI / BZ / SS / MS','CI / BZ / SS / GP')
group by p.id order by p.id;
rollback;

-- POST-MIGRATION ONLY. Each anomaly query should return no rows at initial migration.
begin transaction read only;
select p.id, count(*) filter (where v.value->>'material'='CI / BZ / SS / MS') as brass_ms,
 count(*) filter (where v.value->>'material'='CI / BZ / SS / GP') as brass_gp
from public.ks_products_es p left join lateral jsonb_array_elements(p.variants) v(value) on true
where jsonb_typeof(p.variants)='array' group by p.id
having count(*) filter (where v.value->>'material'='CI / BZ / SS / MS')<>1
 or count(*) filter (where v.value->>'material'='CI / BZ / SS / GP')<>1;
-- Inspect positions in each material array and verify initial new prices are blank
-- unless those exact material entries already existed before migration.
select p.id,v.ordinality,v.value from public.ks_products_es p
cross join lateral jsonb_array_elements(p.variants) with ordinality v
where v.value->>'material' in ('CI / CI / SS / GP','CI / BZ / SS / MS','CI / BZ / SS / GP')
order by p.id,v.ordinality;
select * from keystock.positions where quantity<0;
select company_id,serial_key,count(*) from keystock.reservation_serials_v50115
group by company_id,serial_key having count(*)>1;
select h.* from keystock.reservation_serials_v50115 h
left join keystock.serial_units u on (h.company_id,h.serial_key)=(u.company_id,u.serial_key)
left join keystock.reservations r on (h.company_id,h.reservation_id)=(r.company_id,r.id)
left join keystock.positions p on (h.company_id,h.position_id)=(p.company_id,p.id)
where u.serial_key is null or r.id is null or p.id is null
 or r.released_at is not null or u.position_id is distinct from h.position_id;
select p.id,p.company_id,p.quantity,coalesce(sum(a.remaining),0) as reserved
from keystock.positions p left join keystock.allocations a on (p.company_id,p.id)=(a.company_id,a.position_id)
group by p.id,p.company_id,p.quantity having coalesce(sum(a.remaining),0)>p.quantity;
select schemaname,tablename,rowsecurity from pg_tables where schemaname='keystock' and tablename='reservation_serials_v50115';
select grantee,privilege_type from information_schema.role_table_grants
where table_schema='keystock' and table_name='reservation_serials_v50115'
and grantee in ('PUBLIC','anon','authenticated');
select table_name,column_name,is_nullable from information_schema.columns
where table_schema='keystock' and ((table_name='stock_events' and column_name in
('configuration_snapshot','label_snapshot','operator_name','customer_id','invoice_no'))
or (table_name='options' and column_name='prefix')
or (table_name='parts_v105' and column_name in ('normal_quantity_group','legacy_critical_option','suboptions'))
or (table_name='reservations' and column_name in ('customer_id','invoice_no')))
order by table_name,column_name;
select trigger_name,event_object_table,action_timing from information_schema.triggers
where event_object_schema='keystock' and trigger_name='stock_event_snapshot_v50115';
rollback;
