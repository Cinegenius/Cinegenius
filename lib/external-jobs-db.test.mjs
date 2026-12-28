import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const pg = new PGlite();
const date = offset => new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
const job = {title:'Camera', employer:'Studio', city:'Lima', country:'PE', source_key:'PX-130',
  source_url:'https://studio.test/job',source_identity:'https://studio.test/job',apply_url:'https://studio.test/apply',
  pay:'unpaid',permission:'required',deadline:date(2),last_checked_at:date(-1)};
const read = async (sql, params=[]) => (await pg.query(sql,params)).rows;
const submit = async (changes={}) => (await read("select submit_job_proposal($1,'agent',true) as id",[{...job,...changes}]))[0].id;
const decide = async (id,action,rev=1,proof=null,actor='reviewer') =>
  (await read("select review_job_proposal($1,$2,$3,$4,'Reviewed by editor',$5) as ok",[id,rev,action,actor,proof]))[0].ok;
const visible = () => read('select * from external_job_notices');
before(async()=>{
  await pg.exec('create role anon; create role authenticated; create role service_role bypassrls;');
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261228102500_external_job_proposals.sql',import.meta.url),'utf8'));
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261228111500_job_desk_context.sql',import.meta.url),'utf8'));
  await pg.exec("set role service_role");
});
after(async()=>pg.close());

test('only server calls, pending only, no application inbox, no privilege to rewrite the log',async()=>{
  for(const role of ['anon','authenticated']){
    await pg.exec('reset role; set role '+role);
    await assert.rejects(submit(),/permission denied/);
    await assert.rejects(visible(),/permission denied/);
    await assert.rejects(read('select * from job_proposal_log'),/permission denied/);
  }
  await pg.exec('reset role;set role service_role');
  const id=await submit({status:'approved',created_by_agent:false});
  assert.deepEqual(await visible(),[]);
  await assert.rejects(read("update job_proposals set status='approved'"),/permission denied/);
  await assert.rejects(read("delete from job_proposal_log"),/permission denied/);
  assert.equal(await decide(id,'approve'),false);
  assert.equal(await decide(id,'approve',1,'ticket #42','agent'),false);
  assert.equal(await decide(id,'approve',1,'ticket #42'),true);
  const [row]=await visible();
  assert.equal(row.pay,'unpaid'); assert.equal(row.apply_url,job.apply_url);
  for(const key of ['created_by','user_id','agent_source','evidence','source_key']) assert.ok(!(key in row));
  assert.equal(await decide(id,'hide',1),false);
  assert.equal(await decide(id,'hide',2),true); assert.deepEqual(await visible(),[]);
  assert.equal(await decide(id,'revoke',3),true);
  assert.equal(await decide(id,'approve',4),false);
  assert.deepEqual((await read('select status from job_proposal_log where proposal_id=$1 order by revision',[id])).map(x=>x.status),['pending','approved','hidden','revoked']);
});
test('duplicates by URL, per-host source ID or employer, job, place and date; rejection and link-only',async()=>{
  const id=await submit({permission:'link'});
  for(const data of [
    {title:'Other',source_key:null},
    {title:'Other',source_identity:'https://studio.test/other'},
    {title:'CAMERA',source_identity:'https://other.test/other',source_key:null}
  ])await assert.rejects(submit(data),e=>e.code==='23505');
  assert.equal(await decide(id,'reject'),true);
  const link=await submit({permission:'link',deadline:date(0)});
  assert.equal(await decide(link,'approve'),true);
  assert.equal((await visible()).length,1);
  assert.equal(await decide(link,'revoke',2),true);
  assert.deepEqual(await visible(),[]);
});
test('immediate cutoff even before the expiry run, once-only audit, no revival',async()=>{
  await assert.rejects(submit({deadline:date(-1)}),/invalid_job_dates/);
  await assert.rejects(submit({permission:'granted'}),/check constraint/);
  const id=await submit({permission:'granted',evidence:'approval #123'});
  assert.equal(await decide(id,'approve'),true);
  await pg.exec('reset role');
  await read("update job_proposals set deadline=current_date-1 where id=$1",[id]);
  await pg.exec('set role service_role');
  assert.deepEqual(await visible(),[]);
  await pg.exec('select expire_job_proposals();select expire_job_proposals()');
  assert.deepEqual(await read("select actor,status from job_proposal_log where status='expired'"),[{actor:'system',status:'expired'}]);
  assert.equal(await decide(id,'approve',3),false);
});

test('job desk context stays private after approval', async()=>{
  const id=await submit({source_key:'Desk-2',source_identity:'https://studio.test/desk',source_url:'https://studio.test/desk',title:'Sound',trade:'Production sound',language:'en',review_note:'Private check',permission:'link',evidence:'Legal review #12'});
  assert.deepEqual(await read('select trade,language,review_note from job_proposals where id=$1',[id]),[{trade:'Production sound',language:'en',review_note:'Private check'}]);
  assert.equal(await decide(id,'approve'),true);
  const [item]=await read('select * from external_job_notices where id=$1',[id]);
  assert.equal(item.apply_url,job.apply_url);
  for(const key of ['trade','language','review_note','evidence','created_by'])assert.ok(!(key in item));
});
