-- Read-only checks; execution by the deployment operator after separate approval.
-- Zero exception rows expected in all reconciliation queries.
select 'schema' as check_name, to_regclass('keystock.spare_batches_v50117') as spare_batches,
 to_regclass('keystock.spare_movements_v50117') as spare_movements,
 to_regclass('keystock.batch_daily_sequence_v50117') as daily_sequence,
 to_regprocedure('keystock.api_v50117_prior(text,jsonb)') as prior_api;

with all_batches as (
 select company_id,batch_no from keystock.lots
 union all select company_id,batch_no from keystock.spare_batches_v50117
)
select company_id,batch_no,count(*) from all_batches
group by company_id,batch_no having count(*)<>1 or batch_no !~ '^[0-9]{6}-[0-9]{3}$' or right(batch_no,3)='000';

select b.company_id,b.id,b.batch_no,b.quantity,
 coalesce(sum(case when m.movement_type='receive' then m.quantity else -m.quantity end),0) as ledger_quantity
from keystock.spare_batches_v50117 b
left join keystock.spare_movements_v50117 m on (b.company_id,b.id)=(m.company_id,m.batch_id)
group by b.company_id,b.id,b.batch_no,b.quantity
having b.quantity<>coalesce(sum(case when m.movement_type='receive' then m.quantity else -m.quantity end),0);

select company_id,id,keystock.retained_available_v50117(company_id,id) as remaining
from keystock.missing_components_v105 where purpose='spare' and keystock.retained_available_v50117(company_id,id)<0;

with all_batches as (
 select company_id,batch_no from keystock.lots
 union all select company_id,batch_no from keystock.spare_batches_v50117
)
select b.company_id,b.batch_no,s.last_number
from all_batches b left join keystock.batch_daily_sequence_v50117 s on
 s.company_id=b.company_id and to_char(s.batch_date,'YYMMDD')=left(b.batch_no,6)
where s.last_number is null or s.last_number<right(b.batch_no,3)::integer;

select relname,relrowsecurity,has_table_privilege('authenticated',cl.oid,'SELECT') as direct_authenticated_select,
 has_table_privilege('authenticated',cl.oid,'INSERT') as direct_authenticated_insert
from pg_class cl join pg_namespace ns on ns.oid=cl.relnamespace
where ns.nspname='keystock' and relname in ('spare_batches_v50117','spare_movements_v50117','batch_daily_sequence_v50117');
