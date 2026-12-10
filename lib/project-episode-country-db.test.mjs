import test,{before,after,beforeEach,afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCountryAdminDb} from './test-support/country-admin-fixture.mjs';
let db;
const rows=async(q,p=[])=>(await db.query(q,p)).rows;
const first=async(q,p=[])=>(await rows(q,p))[0];
const rpc=async(name,args)=>(await first('SELECT '+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') result',args)).result;
const source=(actor,kind,id)=>rpc('country_admin_source',[actor,false,kind,id,false]);
const decide=async(actor,kind,id,action,patch={},fields={})=>{const s=await source(actor,kind,id);return rpc('country_admin_decide',[actor,false,kind,id,s.item.revision,action,'SYNTHETIC episode review',true,patch,fields,{}]);};
const grant=(who,country='MX',active=true)=>rpc('service_review_grant',['root',true,who,country,'project',active,true]);
async function rejected(work,code){await db.exec('SAVEPOINT expected_error');try{await assert.rejects(work,e=>e.code===code);}finally{await db.exec('ROLLBACK TO expected_error; RELEASE expected_error');}}
async function draft(extra={}){const d=await first("INSERT INTO project_drafts(user_id,draft_data) VALUES('actor',$1) RETURNING *",[{title:'SYNTHETIC Series',type:'Serie',episode_title:'Original title',myRole:'Gaffer',...extra}]);await rpc('country_admin_submit_project',['actor',d.id,d.updated_at,null,'MX']);return d.id;}
before(async()=>{db=await createCountryAdminDb();await db.exec('RESET ROLE; ALTER TABLE user_settings ADD COLUMN ghost_mode boolean DEFAULT false');await db.exec(readFileSync(new URL('../supabase/migrations/20261130190416_app_project_browse_pages.sql',import.meta.url),'utf8'));await db.exec(readFileSync(new URL('../supabase/migrations/20261210124040_project_episode_number.sql',import.meta.url),'utf8'));await db.exec('SET ROLE service_role');});
after(async()=>db?.close());beforeEach(async()=>db.exec('BEGIN'));afterEach(async()=>db.exec('ROLLBACK'));
test('actual country edit and approval retain independent number/title and the original creator credit',async()=>{
 await grant('mexico');const id=await draft();await decide('mexico','project_draft',id,'edit',{title:'SYNTHETIC Series',type:'Serie',episode_number:4});
 const d=await first('SELECT * FROM project_drafts WHERE id=$1',[id]);assert.equal(d.draft_data.episode_number,4);assert.equal(d.draft_data.episode_title,'Original title');
 const result=await decide('mexico','project_draft',id,'approve',{}, {title:'SYNTHETIC Series',type:'Serie',place_country_code:'MX',episode_number:99});
 const p=await first('SELECT * FROM projects WHERE id=$1',[result.projectId]);assert.equal(p.episode_number,4);assert.equal(p.episode_title,'Original title');assert.equal(p.created_by,'actor');assert.equal((await first('SELECT user_id FROM project_credits WHERE project_id=$1',[p.id])).user_id,'actor');assert.deepEqual(Object.keys(result).sort(),['projectId','saved']);
});
test('country approval cannot cross parent jurisdiction, revoked permission, or accept invalid episode data',async()=>{
 await grant('mexico');const parent=await first("INSERT INTO projects(title,type,place_country_code) VALUES('SYNTHETIC DE','Serie','DE') RETURNING *");
 const id=await draft({series_parent_id:parent.id});await rejected(()=>decide('mexico','project_draft',id,'edit',{title:'SYNTHETIC Series',type:'Serie',episode_number:3}),'42501');
 const other=await draft();await rejected(()=>decide('mexico','project_draft',other,'edit',{title:'SYNTHETIC Series',type:'Serie',episode_number:1.25}),'PT400');
 await grant('mexico','MX',false);await rejected(()=>decide('mexico','project_draft',other,'approve',{}, {title:'SYNTHETIC Series',type:'Serie',place_country_code:'MX'}),'42501');
});
test('country edits of published projects cannot change grouping, season, episode title or episode number',async()=>{
 await grant('mexico');const parent=await first("INSERT INTO projects(title,type,place_country_code) VALUES('SYNTHETIC MX','Serie','MX') RETURNING *");
 const p=await first("INSERT INTO projects(title,type,place_country_code,series_parent_id,season_number,episode_title,episode_number) VALUES('SYNTHETIC Part','Serie','MX',$1,2,'Keep title',7) RETURNING *",[parent.id]);
 await decide('mexico','project',p.id,'edit',{title:'SYNTHETIC Corrected',type:'Serie',year:2026,series_parent_id:null,season_number:9,episode_title:'Forged',episode_number:99});
 const after=await first('SELECT * FROM projects WHERE id=$1',[p.id]);for(const key of ['series_parent_id','season_number','episode_title','episode_number'])assert.equal(after[key],p[key]);
});
