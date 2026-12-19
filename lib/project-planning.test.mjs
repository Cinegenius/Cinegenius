import test from 'node:test';
import assert from 'node:assert/strict';
import {readProjectPhase} from './project-phase.ts';
import {parseProjectPageQuery,projectPageMatchesPhase,projectPageQueryKey} from './project-browse-page.ts';
import {projectBrowseSelection} from './projects-browse.ts';
import {validProjectPhasePatch,projectPhaseLabel} from './project-phase-labels.ts';
import {projectDraftMetadata} from './project-drafts.ts';
import {reviewProjectPatch} from './project-review.ts';
import {fixture} from './test-support/project-browse-fixture.mjs';
import {projectRecordWithDetails} from './project-record.ts';
import {readFileSync,readdirSync} from 'node:fs';
const query={locale:'en',category:null,query:'',country:'',type:'',year:'',director:'',sort:'recent',preferredCountry:''};
const base={title:'Synthetic',year:2026,type:'Serie',director:'Director',place_country_code:'DE',poster_url:null,crew_count:0,created_at:null,updated_at:null};
const select=(rows,changes={})=>projectBrowseSelection(rows,{...query,...changes},'en',k=>k);
const id=n=>`00000000-0000-0000-0000-${String(n).padStart(12,'0')}`;
test('new requests bind phase while absent and empty legacy requests stay unfiltered',()=>{
 for(const phase of [undefined,null,''])assert.equal(parseProjectPageQuery({...query,phase}).phase,null);
 for(const phase of ['planung','entwicklung','dreh']){const parsed=parseProjectPageQuery({...query,phase});assert.equal(parsed.phase,phase);assert.notEqual(projectPageQueryKey(parsed),projectPageQueryKey(query));}
 for(const phase of ['planned','constructor',[],{},2])assert.equal(parseProjectPageQuery({...query,phase}),null);
});
test('a legacy/mismatching response cannot claim a planning query; empty legacy replies are allowed only unfiltered',()=>{
 for(const requested of ['planung','dreh','finanzierung'])for(const reply of [undefined,null,'', 'fertiggestellt'])assert.equal(projectPageMatchesPhase({query:{...query,phase:reply}},{...query,phase:requested}),false);
 assert.equal(projectPageMatchesPhase({query},{...query,phase:null}),true);
 assert.equal(projectPageMatchesPhase({query:{...query,phase:'planung'}},{...query,phase:'planung'}),true);
 assert.equal(projectPageMatchesPhase(null,query),false);
});
test('planning folds a matching child under its finished root without asserting the root phase',()=>{
 const root={...base,id:'root',phase:'fertiggestellt'},child={...base,id:'child',series_parent_id:'root',phase:'finanzierung',episode_title:'New episode'};
 const result=select([root,child],{phase:'planung'});
 assert.equal(result.projects.length,1);assert.equal(result.projects[0].id,'root');assert.deepEqual(result.projects[0].matched_phases,['finanzierung']);
 assert.deepEqual(select([root,child]).projects[0].matched_phases,['fertiggestellt','finanzierung']);
});
test('phase facets honor other filters; unknowns remain unknown and old year never implies phase',()=>{
 const rows=[{...base,id:'a',phase:'entwicklung'},{...base,id:'b',phase:'dreh',place_country_code:'FR',director:'Other'},{...base,id:'c',phase:null,year:2099}];
 assert.deepEqual(select(rows,{country:'DE'}).phases.map(p=>p.value),['planung','entwicklung']);
 assert.deepEqual(select(rows,{phase:'planung'}).projects.map(p=>p.id),['a']);
 assert.deepEqual(select(rows,{phase:'planung'}).directors.map(p=>p.value),['Director']);
 assert.equal(select(rows).projects.length,3);assert.equal(select(rows,{phase:'invalid'}).projects.length,0);
});
test('explicit phase writes are strict, legacy unknown values survive unrelated edits, and metadata keeps dates',()=>{
 for(const status of ['planung','future',false,{},undefined])assert.equal(validProjectPhasePatch({status}),false);
 for(const status of ['dreh',null,''])assert.equal(validProjectPhasePatch({status}),true);
 assert.equal(validProjectPhasePatch({title:'Changed'},{status:'legacy'}),true);
 assert.equal(validProjectPhasePatch({status:'legacy'},{status:'legacy'}),true);
 const metadata=projectDraftMetadata({status:'finanzierung',shoot_start:'2027-03-08',crew_entries:[{name:'Private',role:'Camera'}]},'draft');
 assert.equal(metadata.project_details.status,'finanzierung');assert.equal(metadata.project_details.shoot_start,'2027-03-08');
 const draft={title:'Synthetic',alt_title:'',type:'Kurzfilm',director:'',description:'',production_company:'',year:''};
 assert.equal(reviewProjectPatch({...draft,status:'planung'}),null);assert.equal(reviewProjectPatch({...draft,status:'entwicklung'}).status,'entwicklung');assert.equal(Object.hasOwn(reviewProjectPatch(draft),'status'),false);
});
test('every catalogue has phase wording and all seven real labels, including Arabic and Swahili',()=>{
 for(const file of readdirSync('messages').filter(x=>x.endsWith('.json'))){const catalog=JSON.parse(readFileSync('messages/'+file,'utf8'));const t=k=>{const v=k.split('.').reduce((o,p)=>o?.[p],catalog);assert.equal(typeof v,'string',file+':'+k);assert.ok(v.trim());return v};
 for(const key of ['label','planning','unknown','hint','matches','invalid','all'])t('ProjectPhase.'+key);
 for(const phase of ['entwicklung','finanzierung','vorbereitung','dreh','postproduktion','fertiggestellt','veroeffentlicht',null])projectPhaseLabel(phase,t);}
});
test('paged phase selection and facets match local selection; changing a phase invalidates saved pages',async()=>{
 const f=await fixture();try{
 await f.db.query("UPDATE projects SET metadata=jsonb_set(metadata,'{project_details,status}',to_jsonb(CASE WHEN id=$1 THEN 'fertiggestellt' WHEN id=$2 THEN 'entwicklung' ELSE 'dreh' END))",[id(1),id(2)]);
 const page=await f.read({phase:'planung'});assert.equal(page.total,1);assert.equal(page.items[0].id,id(1));assert.deepEqual(page.items[0].matched_phases,['entwicklung']);assert.equal(page.query.phase,'planung');
 assert.ok(page.facets.phases.some(p=>p.value==='dreh'));
 const filming=await f.read({phase:'dreh'});assert.equal(filming.items.length,24);assert.ok(filming.nextCursor);
 await assert.rejects(f.read({phase:'planung'},filming.nextCursor),e=>e.code==='invalid_cursor');
 await f.db.query("UPDATE projects SET metadata=jsonb_set(metadata,'{project_details,status}','\"postproduktion\"') WHERE id=$1",[id(2)]);
 assert.equal((await f.api.checkProjectPage(page.query,JSON.stringify(['fixture-user','fixture-session']),page.ticket)).unchanged,false);
 assert.equal((await f.read({phase:'planung'})).total,0);
 }finally{await f.close();}
});
test('old database projection is rejected explicitly instead of treating absent phase data as filtered success',async()=>{
 const f=await fixture({legacyPhaseSchema:true});try{await assert.rejects(f.read({phase:'planung'}),e=>e.code==='unavailable');}finally{await f.close();}
});

test('explicitly clearing the phase removes only the legacy phase fallback; omission preserves it',()=>{
 const metadata={status:'dreh',private_note:'keep',project_details:{country:'DE'}};
 const untouched=projectDraftMetadata({metadata},'draft');assert.equal(untouched.status,'dreh');
 const cleared=projectDraftMetadata({metadata,status:null},'draft');assert.equal(cleared.status,undefined);assert.equal(cleared.project_details.status,null);assert.equal(cleared.private_note,'keep');assert.equal(cleared.project_details.country,'DE');
 assert.equal(readProjectPhase(projectRecordWithDetails({metadata:cleared}).status),null);
});
