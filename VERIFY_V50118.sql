-- Read-only migration verification; expected zero exception_rows in every reconciliation.
select to_regclass('keystock.restoration_allocations_v50118') as allocation_table,
       to_regprocedure('keystock.restore_group_v50118(text,uuid,jsonb)') as restore_function,
       to_regprocedure('keystock.api_v50118_prior(text,jsonb)') as retained_api,
       exists(select 1 from information_schema.columns where table_schema='keystock' and table_name='reservations' and column_name='po_no') as po_column;
select count(*) as exception_rows from (
  select m.company_id,m.id,m.quantity,m.restored_event,coalesce(sum(a.quantity),0) as restored
  from keystock.missing_components_v105 m join keystock.restoration_allocations_v50118 a on (a.company_id,a.missing_id)=(m.company_id,m.id)
  group by m.company_id,m.id,m.quantity,m.restored_event
  having sum(a.quantity)>m.quantity or (sum(a.quantity)=m.quantity)<>(m.restored_event is not null)
) q;
select count(*) as exception_rows from keystock.incomplete_units_v105 u
 where u.closed_at is not null and exists(select 1 from keystock.missing_components_v105 m where m.company_id=u.company_id and m.unit_id=u.id and m.restored_event is null);
select count(*) as exception_rows from keystock.restoration_allocations_v50118 a
 left join keystock.spare_movements_v50117 m on (m.company_id,m.request_id)=(a.company_id,a.id)
 where (a.batch_id is not null or a.retained_id is not null) and (m.id is null or m.quantity<>a.quantity or m.batch_id is distinct from a.batch_id or m.retained_id is distinct from a.retained_id or m.destination_missing_id<>a.missing_id);
select count(*) as exception_rows from keystock.missing_components_v105 m
 where m.purpose='spare' and keystock.retained_available_v50117(m.company_id,m.id)<0;
select count(*) as exception_rows from (
 select b.company_id,b.id,b.quantity from keystock.spare_batches_v50117 b left join keystock.spare_movements_v50117 m on (m.company_id,m.batch_id)=(b.company_id,b.id)
 group by b.company_id,b.id,b.quantity having b.quantity<>coalesce(sum(case when m.movement_type='receive' then m.quantity else -m.quantity end),0)
) q;
select relname,relrowsecurity,has_table_privilege('authenticated',c.oid,'SELECT') as direct_select,has_table_privilege('authenticated',c.oid,'INSERT') as direct_insert
 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='keystock' and c.relname='restoration_allocations_v50118';
