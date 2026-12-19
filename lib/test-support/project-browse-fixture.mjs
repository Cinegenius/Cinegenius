import * as phases from "../project-phase.ts";
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {PGlite} from '@electric-sql/pglite';
import {projectBrowseSelection,sortProjects} from '../projects-browse.ts';
import * as categories from '../project-category-filter.ts';
import * as contracts from '../project-browse-page.ts';
import * as cursor from '../project-browse-cursor.ts';
import {countryCode} from '../places/core.ts';
import {publicProjectMedia} from '../project-media-rights.ts';
import {projectRecordWithDetails} from '../project-record.ts';
import {SUPPORTED_LOCALES} from '../i18n/locales.ts';
import {createProjectBrowseMemory,retainProjectPage} from '../project-browse-memory.ts';
const require=createRequire(import.meta.url);
const sql=readFileSync(new URL('../../supabase/migrations/20261130190416_app_project_browse_pages.sql',import.meta.url),'utf8');
function load(file,mocks){const m={exports:{}};const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;new Function('require','module','exports',js)(name=>Object.hasOwn(mocks,name)?mocks[name]:require(name),m,m.exports);return m.exports;}
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
const query={locale:'de',category:null,query:'',country:'',type:'',year:'',director:'',sort:'year_desc',preferredCountry:''};
const scope=contracts.projectPageScope('fixture-user','fixture-session');
const secret='fixture-only-not-a-real-secret-value-32';
process.env.APP_PROJECT_BROWSE_ENABLED='true';process.env.PROJECT_BROWSE_CURSOR_SECRET=secret;
export async function fixture({ size = 107, legacyPhaseSchema = false } = {}){
 const db=new PGlite();
 await db.exec(`CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role BYPASSRLS;
 CREATE TABLE projects(id uuid PRIMARY KEY,title text,year int,type text,director text,poster_url text,metadata jsonb DEFAULT '{}',created_by text,created_at timestamptz DEFAULT now(),updated_at timestamptz DEFAULT now(),series_parent_id uuid REFERENCES projects(id) ON DELETE SET NULL,season_number int,episode_title text);
 CREATE INDEX project_series_parent_idx ON projects(series_parent_id);
 CREATE TABLE profiles(user_id text PRIMARY KEY,display_name text);
 CREATE TABLE user_settings(user_id text PRIMARY KEY,ghost_mode boolean,profile_visibility text);
 CREATE TABLE project_credits(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),project_id uuid REFERENCES projects(id) ON DELETE CASCADE,user_id text,UNIQUE(project_id,user_id));
 GRANT SELECT ON projects,profiles,user_settings,project_credits TO service_role;
 INSERT INTO profiles VALUES('named','Visible'),('private','Private'),('member','Members'),('ghost','Ghost'),('empty',' '),('unicode-space',U&'\\00A0');
 INSERT INTO user_settings VALUES('named',false,'public'),('private',false,'private'),('member',false,'members'),('ghost',true,'public');`);
 await db.exec(sql);
 if (!legacyPhaseSchema) {
  await db.exec('ALTER TABLE projects ADD COLUMN episode_number integer');
  const phaseSql=readFileSync(new URL('../../supabase/migrations/20261219143000_project_planning_phases.sql',import.meta.url),'utf8');
  await db.exec(phaseSql.slice(phaseSql.indexOf('CREATE OR REPLACE FUNCTION public.project_browse_snapshot_v1'),phaseSql.lastIndexOf('COMMIT;')));
 }
 await db.query(`INSERT INTO projects(id,title,year,type,director,metadata,created_by,created_at,updated_at)
 SELECT ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid,'Film '||i,CASE WHEN i=107 THEN 1991 ELSE 2026 END,CASE WHEN i<4 THEN 'Serie' ELSE 'Spielfilm' END,CASE WHEN i=107 THEN 'Last director' ELSE 'Regie' END,jsonb_build_object('project_details',jsonb_build_object('country',CASE WHEN i=107 THEN 'IT' ELSE 'DE' END)),'author','2026-01-01','2026-01-01' FROM generate_series(1,$1)i`,[size]);
 await db.query("UPDATE projects SET series_parent_id=$1,episode_title='Late episode',year=2023 WHERE id=$2",[id(1),id(2)]);
 await db.exec("INSERT INTO project_credits(project_id,user_id) SELECT p.id,u.user_id FROM projects p CROSS JOIN profiles u");
 const calls=[]; let beforeRpc=null;
 const rpc=async(name,args={})=>{calls.push({name,args});try{
  if(beforeRpc) await beforeRpc(name,args);
  const result=name==='project_browse_snapshot_v1'?await db.query('SELECT project_browse_snapshot_v1($1) value',[args.p_metadata]):await db.query('SELECT project_browse_page_v1($1,$2,$3,$4,$5) value',[args.p_revision,args.p_groups,args.p_crew_sort,args.p_offset,args.p_limit]);
  calls.at(-1).responseBytes=Buffer.byteLength(JSON.stringify(result.rows[0].value));
  return {data:result.rows[0].value,error:null};
 }catch(e){return {data:null,error:{code:e.code}};}};
 const api=load('lib/project-browse-page-server.ts',{'./project-phase':phases,'server-only':{},'@/lib/db':{db:{rpc}},'@/lib/places/core':{countryCode},'@/lib/project-record':{projectRecordWithDetails},'@/lib/project-media-rights':{publicProjectMedia},'@/lib/projects-browse':{projectBrowseSelection,sortProjects},'@/lib/project-category-filter':categories,'@/lib/project-browse-page':contracts,'@/lib/project-browse-cursor':cursor});
 const read=(q={},token=null,limit=24)=>api.readProjectPage({...query,...q},scope,k=>k,token,limit);
 return {db,api,read,calls,intercept:fn=>{beforeRpc=fn},close:()=>db.close(),rev:async()=>(await db.query('SELECT revision::text FROM project_browse_revision')).rows[0].revision};
}
