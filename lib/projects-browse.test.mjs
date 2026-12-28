import test from 'node:test';
import assert from 'node:assert/strict';
import {projectCategoryForType} from './project-category-filter.ts';
import {projectBrowseSelection,sortProjects} from './projects-browse.ts';
test('both creation flows produce formats found in the same category',()=>{
 for(const [category,types] of Object.entries({werbung:['Werbefilm','Werbefilm / Commercial'],corporate:['Corporate','Corporate Film','Imagefilm'],event:['Event','Event / Live'],'social-media':['Social Media','Social Media Content']}))for(const type of types)assert.equal(projectCategoryForType(type),category);
 assert.equal(projectCategoryForType('A member format'),null);
});
test('year sorting keeps unknown years last; recent sorts actual updates without changing input',()=>{
 const rows=[{id:'a',title:'A',year:2020,updated_at:'2026-11-13'},{id:'b',title:'B',year:null,updated_at:'2020-01-01'},{id:'c',title:'C',year:2025,updated_at:'2025-01-01'}];
 assert.deepEqual(sortProjects(rows,'year_desc','de').map(x=>x.id),['c','a','b']);
 assert.deepEqual(sortProjects(rows,'year_asc','de').map(x=>x.id),['a','c','b']);
 assert.deepEqual(sortProjects(rows,'recent','de').map(x=>x.id),['a','c','b']);
 assert.deepEqual(rows.map(x=>x.id),['a','b','c']);
});

test('project categories follow the other filters on the full catalogue, without collapsing episodes or a current selection into the option list',()=>{
 const base={title:'Berlin',type:'Kurzfilm',place_country_code:'DE',director:'Alex',year:2026,phase:'dreh'};
 const rows=[
  ...Array.from({length:26},(_,i)=>({...base,id:String(i)})),
  {...base,id:'later',type:'Werbefilm',phase:'entwicklung',director:'Kim'},
  {...base,id:'other',type:'Fotografie',title:'Madrid',place_country_code:'ES',phase:'entwicklung',director:'Ari'},
  {...base,id:'older',type:'Dokumentation',year:2024},
 ];
 const select=filters=>projectBrowseSelection(rows,{country:'DE',query:'',year:'2026',type:'',director:'',...filters},'de',key=>key);
 assert.deepEqual(select({}).categories,['film','werbung']);
 assert.deepEqual(select({category:'film'}).categories,['film','werbung']);
 assert.deepEqual(select({categories:['film','werbung']}).categories,['film','werbung']);
 assert.deepEqual(select({category:'film'}).types.map(item=>item.value),['Kurzfilm']);
 assert.deepEqual(select({country:'',phase:'planung'}).categories,['werbung','foto']);
 assert.deepEqual(select({phase:'planung'}).categories,['werbung']);
 assert.deepEqual(select({country:'',query:'Madrid'}).categories,['foto']);
 const zero=select({country:'DE',director:'Ari'});
 assert.equal(zero.projects.length,0);
 assert.equal(zero.director,'Ari');
 assert.deepEqual(zero.directors.map(d=>d.value),['Alex','Ari','Kim']);
 assert.deepEqual(zero.countries.map(c=>c.value),['ES']);
 assert.equal(select({director:'no longer in the catalogue'}).director,'');
});

test('the public project page reader takes categories from the complete matching projection, not the 24 returned cards',async()=>{
 const ts=(await import('typescript')).default;
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('./project-browse-page-server.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const projects=Array.from({length:28},(_,i)=>({id:String(i),title:'Example '+i,type:i<26?'Kurzfilm':i===26?'Werbefilm':'Fotografie',country:i===27?'ES':'DE',year:2025,director:'Alex'}));
 const modules={
  'server-only':{},'./project-phase':{readProjectPhase:()=>null},
  '@/lib/db':{db:{rpc:async(name,params)=>{
   if(name==='project_browse_snapshot_v1')return {data:{phase_contract:1,revision:'7',projects}};
   assert.equal(name,'project_browse_page_v1');
   return {data:{revision:'7',items:params.p_groups.slice(0,24).map(({id})=>({id,crew_count:0,media:{id}}))}};
  }}},
  '@/lib/places/core':{countryCode:value=>value},'@/lib/project-record':{projectRecordWithDetails:row=>row},
  '@/lib/project-media-rights':{publicProjectMedia:()=>({poster_url:null})},
  '@/lib/projects-browse':{projectBrowseSelection,sortProjects},
  '@/lib/project-browse-page':{projectPageQueryKey:JSON.stringify},
  '@/lib/project-browse-cursor':{signProjectCursor:()=> 'fixture'},
 };
 const api={};
 new Function('require','exports','process',code)(name=>{assert.ok(Object.hasOwn(modules,name),name);return modules[name];},api,
  {env:{APP_PROJECT_BROWSE_ENABLED:'true',PROJECT_BROWSE_CURSOR_SECRET:'test-only-placeholder'.repeat(2)}});
 const result=await api.readProjectPage({query:'',locale:'de',category:'film',type:'',country:'DE',year:'',director:'',sort:'year_desc'},'fixture',key=>key);
 assert.equal(result.total,26);
 assert.equal(result.items.length,24);
 assert.deepEqual(result.facets.categories,['film','werbung']);
 assert.deepEqual(result.facets.types.map(item=>item.value),['Kurzfilm']);
});
