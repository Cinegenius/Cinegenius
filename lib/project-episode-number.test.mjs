import test from 'node:test';
import assert from 'node:assert/strict';
import {seriesFields,seriesEntryNumbers,sortSeriesEntries} from './project-series.ts';
import {sanitizeProjectDraftData} from './project-drafts.ts';
import {reviewProjectPatch} from './project-review.ts';
import {projectRecordWithDetails,toPublicProjectRecord} from './project-record.ts';
import {reviewFields} from './admin-review.ts';
const parent='10000000-0000-4000-8000-000000000001';
const entry=(id,extra={})=>({id,title:'Die Chefin',type:'Serie',year:2026,series_parent_id:parent,season_number:2,...extra});
const numbering=(key,{number})=>key==='season'?`Staffel ${number}`:`Folge ${number}`;
test('episode number and title are independent optional fields and survive draft sanitization',()=>{
 for(const [number,title] of [[5,'Die Zeugin'],[5,''],[null,'Ein eigener Film'],[null,'']]){
  const draft=sanitizeProjectDraftData({title:'Die Chefin',type:'Serie',series_parent_id:parent,season_number:'2',episode_number:number,episode_title:title,owner:'forged'});
  assert.equal(draft.owner,undefined);
  const result=seriesFields(draft);
  assert.equal(result.episode_number,number);assert.equal(result.episode_title,title||null);assert.equal(result.season_number,2);
 }
 assert.equal(Object.hasOwn(sanitizeProjectDraftData({title:'Legacy'}),'episode_number'),false);
 assert.equal(seriesFields({type:'Serie',episode_number:'0005'}).episode_number,5);
 assert.equal(seriesFields({type:'Serie',episode_number:9999}).episode_number,9999);
});
test('invalid numbers and episode information on non-series types are rejected',()=>{
 for(const value of [true,[],{},0,-1,10000,1.5,NaN,Infinity,'0','-3','1.5','1e2','0x10','abc',' 5 ',' ']){
  assert.equal(seriesFields({type:'Serie',episode_number:value}),null,String(value));
 }
 for(const type of ['Film','Werbefilm','Abschlussfilm'])assert.equal(seriesFields({type,episode_number:5}),null);
});
test('admin review preserves both fields and rejects fractional episodes',()=>{
 const draft={title:'Die Chefin',alt_title:'',type:'Serie',director:'',description:'',production_company:'',year:'2026',series_parent_id:parent,season_number:'2',episode_number:'5',episode_title:' Die Zeugin '};
 const patch=reviewProjectPatch(draft);assert.equal(patch.episode_number,5);assert.equal(patch.episode_title,'Die Zeugin');
 assert.equal(reviewProjectPatch({...draft,episode_number:1.5}),null);
 assert.equal(reviewProjectPatch({...draft,episode_number:''}).episode_number,null);
 const {episode_number,...legacy}=draft;assert.equal(Object.hasOwn(reviewProjectPatch(legacy),'episode_number'),false);
});
test('public project projection carries episode data without exposing private metadata',()=>{
 const project=entry('episode',{episode_number:5,episode_title:'Die Zeugin',metadata:{private_note:'secret'}});
 const visible=toPublicProjectRecord(projectRecordWithDetails(project));
 assert.equal(visible.episode_number,5);assert.equal(visible.episode_title,'Die Zeugin');assert.equal(visible.season_number,2);
 assert.doesNotMatch(JSON.stringify(visible),/secret/);
 assert.deepEqual(reviewFields('project',project).filter(f=>['episode_number','episode_title'].includes(f.key)),[{key:'episode_number',value:5},{key:'episode_title',value:'Die Zeugin'}]);
});
test('numbering is localized without inventing a season or title',()=>{
 assert.equal(seriesEntryNumbers(entry('x',{episode_number:5}),numbering),'Staffel 2 · Folge 5');
 assert.equal(seriesEntryNumbers({episode_number:5},numbering),'Folge 5');
 assert.equal(seriesEntryNumbers({},numbering),'');
});
test('episodes sort numerically inside a year and season; legacy titled films remain',()=>{
 const entries=[entry('ten',{episode_number:10}),entry('named',{episode_title:'Film'}),entry('two',{episode_number:2}),entry('season3',{season_number:3,episode_number:1}),entry('old',{year:2025,episode_number:1})];
 assert.deepEqual(sortSeriesEntries(entries).map(e=>e.id),['two','ten','named','season3','old']);
 assert.equal(entries[0].id,'ten');
});
