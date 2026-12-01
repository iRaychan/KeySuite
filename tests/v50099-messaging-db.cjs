'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');

async function run(){
  const db=new PGlite();
  const people=Object.fromEntries(['owner','user','peer','outsider','archived'].map((name,i)=>
    [name,'10000000-0000-4000-8000-00000000000'+(i+1)]));
  const nonce=n=>'20000000-0000-4000-8000-00000000000'+n;
  const role=async(name)=>db.exec(`reset role; set request.jwt.claim.sub='${people[name]}'; set role authenticated`);
  const directory=company=>db.query('select user_id from public.keysuite_keyhq_avatar_directory_v42925($1) order by user_id',[company]);
  try{
    await db.exec(`
      create role anon; create role authenticated;
      create schema auth;
      grant usage on schema auth to authenticated;
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create table auth.users(id uuid primary key,email text);
      create table public.ks_user_access(email text,company_id text,role text,active boolean);
    `);
    for(const [name,id] of Object.entries(people)){
      const email=name+'@fixture.invalid';
      await db.query('insert into auth.users values($1,$2)',[id,email]);
      await db.query('insert into public.ks_user_access values($1,$2,$3,$4)',
        [email,name==='outsider'?'other':'test',name==='owner'?'owner':'user',name!=='archived']);
    }
    for(const file of ['20261024030000_keyhq_user_avatar_profiles_v42925.sql',
      '20261024134905_keyhq_v09_social.sql','20261024184425_keyhq_v010_groups_rides.sql']){
      await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',file),'utf8'));
    }
    for(const who of ['owner','user']){
      await role(who);
      assert.deepEqual((await directory('test')).rows.map(r=>r.user_id),[people.owner,people.user,people.peer]);
      assert.deepEqual((await directory('other')).rows,[]);
    }
    await role('archived');
    assert.deepEqual((await directory('test')).rows,[]);
    await db.exec('reset role; set role anon');
    await assert.rejects(directory('test'),/permission denied/);
    await role('owner');
    const send=(to,body,n)=>db.query(
      "insert into public.ks_keyhq_messages_v09(company_id,recipient_id,nonce,body) values('test',$1,$2,$3)",
      [to,nonce(n),body]);
    await send(people.user,'direct fixture',1);
    await assert.rejects(send(people.outsider,'denied',2),/row-level security/);
    const createGroup=members=>db.query(
      "select public.keysuite_keyhq_groups_v010('test','create',p_name=>'Local group',p_users=>$1) as id",[members]);
    await assert.rejects(createGroup([people.archived]),/Enabled company employees only/);
    const {id:group}=(await createGroup([people.user])).rows[0];
    await db.query("select public.keysuite_keyhq_groups_v010('test','send',$1,p_body=>'group fixture',p_nonce=>$2)",[group,nonce(3)]);
    await role('user');
    assert.deepEqual((await db.query('select body from ks_keyhq_messages_v09')).rows,[{body:'direct fixture'}]);
    assert.deepEqual((await db.query('select body from ks_keyhq_group_messages_v010')).rows,[{body:'group fixture'}]);
    assert.equal(Number((await db.query('select unread from keysuite_keyhq_inbox_v010()')).rows[0].unread),1);
    await send(people.owner,'fixture reply',4);
    await role('owner');
    assert.equal((await db.query('select count(*) from ks_keyhq_messages_v09')).rows[0].count,2);
    for(const who of ['peer','outsider']){
      await role(who);
      assert.deepEqual((await db.query('select body from ks_keyhq_messages_v09')).rows,[]);
      assert.deepEqual((await db.query('select body from ks_keyhq_group_messages_v010')).rows,[]);
    }
    console.log('PASS real messaging SQL on synthetic accounts: owner and user directory, inactive and tenant filtering, two-way private history, group send and unread count, same-company nonparticipant and cross-company privacy.');
  }finally{await db.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
