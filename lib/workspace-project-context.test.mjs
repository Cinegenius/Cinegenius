/** Synthetic delegates exercise the real six gateway bodies against the frozen predecessor.
 * Actual authorization/data behavior is covered separately by collaboration/files tests. */
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createWorkspaceBrowserFixture} from './test-support/workspace-browser-fixture.mjs';
const predecessor=process.env.CG_CONTEXT_PREDECESSOR_MIGRATION;
const names=['v1','library','working','purges','restore','references'],actor='user_Alpha',session='a'.repeat(64);
let f,h,project,oldSQL,newSQL;const observations=[];
const context=()=>h.value("SELECT current_setting('cg.workspace_project',true) v");
const normalized=v=>v===''?null:v;
function functionSQL(sql,name){const start=sql.indexOf('CREATE FUNCTION public.workspace_team_file_browser_collaboration_'+name+'('),end=sql.indexOf('$$;',start);assert.ok(start>=0&&end>start,name);return sql.slice(start,end+3).replace('CREATE FUNCTION','CREATE OR REPLACE FUNCTION');}
async function install(sql){for(const name of names)await h.pg.exec(functionSQL(sql,name));}
const cases=()=>[
 ['v1','SELECT workspace_team_file_browser_collaboration_v1($1,$2,$3,$4::jsonb) v',[actor,session,'list_projects','{"scope":"mine"}']],
 ['library','SELECT workspace_team_file_browser_collaboration_library($1,$2,$3,$4,$5::jsonb) v',[actor,session,project,'list','{}']],
 ['working','SELECT workspace_team_file_browser_collaboration_working($1,$2,$3,$4,$5::jsonb) v',[actor,session,project,'list','{}']],
 ['purges','SELECT workspace_team_file_browser_collaboration_purges($1,$2,$3,$4::jsonb) v',[actor,session,'preview','{}']],
 ['restore-scope','SELECT workspace_team_file_browser_collaboration_restore($1,$2,$3::jsonb,$4) v',[actor,session,'{}',null]],
 ['restore-ack','SELECT workspace_team_file_browser_collaboration_restore($1,$2,$3::jsonb,$4) v',[actor,session,'{}','b'.repeat(64)]],
 ['references-project','SELECT workspace_team_file_browser_collaboration_references($1,$2,$3,$4,$5::jsonb) v',[actor,session,project,'project','{}']],
 ['references-list','SELECT workspace_team_file_browser_collaboration_references($1,$2,$3,$4,$5::jsonb) v',[actor,session,project,'list','{}']],
];
before(async()=>{
 assert.ok(predecessor,'Pin the archived original migration explicitly');oldSQL=readFileSync(predecessor,'utf8');newSQL=readFileSync('supabase/migrations/20261210142248_workspace_project_collaboration_context.sql','utf8');
 f=await createWorkspaceBrowserFixture({library:true});h=f.h;
 await h.pg.query("INSERT INTO profiles(user_id,display_name) VALUES($1,'SYNTHETIC boundary user') ON CONFLICT(user_id) DO NOTHING",[actor]);
 project=(await h.value('SELECT workspace_team_file_browser_v1($1,$2,$3,$4::jsonb) v',[actor,session,'create_project',JSON.stringify({scope:'mine',title:'SYNTHETIC boundary',key:'synthetic-boundary-project'})])).project.id;
 for(const name of ['workspace_team_file_browser_v1','workspace_team_file_browser_library','workspace_team_file_browser_working','workspace_team_file_purges_v1','workspace_team_file_restore_scope','workspace_team_file_restore_ack','workspace_team_file_browser_project']){
  const definition=(await h.rows("SELECT pg_get_function_arguments(oid) args,pg_get_function_result(oid) result FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname=$1",[name]))[0];assert.ok(definition);
  const isProject=name==='workspace_team_file_browser_project';
  const body=[
   'DECLARE seen text:=current_setting(\'cg.workspace_project\',true);nested jsonb;row_value workspace_team_browser_projects;',
   'BEGIN',
   "IF current_setting('cg.synthetic_mode',true)='error' THEN RAISE EXCEPTION USING ERRCODE='PT404',MESSAGE='SYNTHETIC delegated rejection';END IF;",
   "PERFORM set_config('cg.workspace_project','SYNTHETIC delegate context',true);",
   "IF current_setting('cg.synthetic_mode',true)='nested' AND current_setting('cg.synthetic_depth',true)='0' THEN",
   "PERFORM set_config('cg.synthetic_depth','1',true);",
   "nested:=workspace_team_file_browser_collaboration_purges('user_Alpha',repeat('a',64),'preview','{}');",
   "IF nullif(nested->>'entry','') IS NOT NULL OR current_setting('cg.workspace_project',true)<>'SYNTHETIC delegate context' THEN RAISE EXCEPTION 'nested boundary changed';END IF;",
   'END IF;',
   isProject?'SELECT * INTO row_value FROM workspace_team_browser_projects WHERE id=$2;RETURN row_value;':"RETURN jsonb_build_object('syntheticDelegate','"+name+"','entry',coalesce(seen,''),'nested',nested);",
   'END',
  ].join('\n');
  await h.pg.exec('CREATE OR REPLACE FUNCTION public.'+name+'('+definition.args+') RETURNS '+definition.result+' LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $synthetic$'+body+'$synthetic$;');
 }
});
after(async()=>{if(process.env.CG_CONTEXT_EVIDENCE_DIR){mkdirSync(process.env.CG_CONTEXT_EVIDENCE_DIR,{recursive:true,mode:0o700});writeFileSync(resolve(process.env.CG_CONTEXT_EVIDENCE_DIR,'gateway-parity.synthetic.json'),JSON.stringify(observations,null,2)+'\n',{mode:0o600});}await f?.close();});
async function execute(sql,label,query,args,prior,mode){
 await h.pg.exec('BEGIN');try{
  await install(sql);await h.pg.exec('SET LOCAL ROLE service_role');
  assert.equal(await h.value("SELECT rolsuper v FROM pg_roles WHERE rolname=current_user"),false);
  assert.equal(await h.value("SELECT has_parameter_privilege(current_user,'cg.workspace_project','SET') v"),false);
  await h.value("SELECT set_config('cg.workspace_project',$1,true) v",[prior]);
  await h.value("SELECT set_config('cg.synthetic_mode',$1,true) v",[mode]);await h.value("SELECT set_config('cg.synthetic_depth','0',true) v");
  const before=await context();let result;await h.pg.exec('SAVEPOINT invoke');
  try{result={value:await h.value(query,args)};await h.pg.exec('RELEASE SAVEPOINT invoke');}
  catch(error){result={sqlstate:error.code,message:error.message};await h.pg.exec('ROLLBACK TO SAVEPOINT invoke;RELEASE SAVEPOINT invoke');}
  const restored=await context();assert.equal(normalized(restored),normalized(before),label+': '+mode);if(prior!=='')assert.equal(restored,prior);
  return result;
 }finally{await h.pg.exec('ROLLBACK');}
}
test('absent context becomes semantically empty and repeated calls on one connection do not retain it',async()=>{
 assert.equal(await context(),null);
 await h.pg.exec('BEGIN');try{await h.pg.exec('SET LOCAL ROLE service_role');await h.value("SELECT set_config('cg.synthetic_mode','success',true) v");for(const [label,query,args]of cases()){await h.value(query,args);assert.equal(normalized(await context()),null,label);}}finally{await h.pg.exec('ROLLBACK');}
});
for(const gateway of ['v1','library','working','purges','restore-scope','restore-ack','references-project','references-list']){
 test(gateway+': predecessor output/SQLSTATE, prior context and nested restoration under a nonsuperuser',async()=>{
  const [label,query,args]=cases().find(x=>x[0]===gateway);
  for(const prior of ['', '{"SYNTHETIC":"outer ä東京","session":"untrusted prior"}'])for(const mode of ['success','error','nested']){
   const before=await execute(oldSQL,label,query,args,prior,mode),after=await execute(newSQL,label,query,args,prior,mode);
   assert.deepEqual(after,before,label+': '+mode);if(mode==='error')assert.equal(after.sqlstate,'PT404');else assert.ok(after.value);
   observations.push({gateway,priorEmpty:prior==='',mode,outputsAndSQLSTATEEqual:true,contextRestored:true,effectiveSuperuser:false,parameterGrant:false});
  }
 });
}
