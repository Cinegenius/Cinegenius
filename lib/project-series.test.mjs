import test from 'node:test';
import assert from 'node:assert/strict';
import {projectYears,seriesFields,seriesEntryName} from './project-series.ts';
import {projectBrowseSelection,sortProjects} from './projects-browse.ts';
const project=(id,year,extra={})=>({id,title:'Die Chefin',type:'Serie',year,director:'First Director',poster_url:null,crew_count:1,series_crew_count:3,place_country_code:'DE',updated_at:'2026-11-29',created_at:'2026-11-01',...extra});
const rows=[project('root',2021),project('part1',2023,{series_parent_id:'root',episode_title:'The Bridge'}),project('part2',2026,{series_parent_id:'root',episode_title:'The Witness',director:'Other Director',place_country_code:'AT'}),project('other',2025,{title:'Same name remake'})];
const browse=filters=>projectBrowseSelection(rows,{query:'',country:'',type:'',year:'',director:'',...filters},'de',key=>key);
test('directory folds only explicit groups while preserving actual years with gaps',()=>{
 const result=browse({}).projects;assert.equal(result.length,2);const root=result.find(p=>p.id==='root');assert.equal(root.series_years,'2021, 2023, 2026');assert.equal(root.crew_count,3);assert.equal(root.year,2026);
 const copies=projectBrowseSelection([project('a',2026),project('b',2026)],{query:'',country:'',type:'',year:'',director:''},'de',k=>k);assert.equal(copies.projects.length,2);
});
test('filter intersections belong to the same production, not unrelated years of a series',()=>{
 assert.equal(browse({country:'DE',year:'2026'}).projects.length,0);
 assert.equal(browse({country:'AT',year:'2026'}).projects[0].id,'root');
 assert.equal(browse({country:'AT',query:'The Bridge'}).projects.length,0);
 assert.deepEqual(browse({country:'AT'}).years.map(x=>x.value),['2026']);
});
test('individual title and alternate title search reaches the series; sorting uses matching production years',()=>{
 assert.equal(browse({query:'Witness'}).projects[0].id,'root');
 assert.deepEqual(sortProjects(browse({}).projects,'year_asc','de').map(x=>x.id),['root','other']);
 assert.deepEqual(sortProjects(browse({}).projects,'year_desc','de').map(x=>x.id),['root','other']);
 assert.equal(browse({year:'2023'}).projects[0].year,2023);
});
test('named films need no season; malformed relations and unrelated types are rejected',()=>{
 assert.deepEqual(seriesFields({type:'Serie',episode_title:'The Bridge'}),{series_parent_id:null,season_number:null,episode_number:null,episode_title:'The Bridge'});
 for(const input of [{type:'Film',episode_title:'Bad'},{type:'Serie',season_number:-1},{type:'Serie',season_number:1.5},{type:'Serie',series_parent_id:'forged'},{type:'Serie',episode_title:{bad:true}}])assert.equal(seriesFields(input),null);
 assert.equal(seriesEntryName({title:'Series',episode_title:'Named film'},'Series'),'Named film');assert.equal(seriesEntryName({title:'Original film'},'Series'),'Original film');
 assert.equal(projectYears([2021,2023,2024,2026,2026,null]),'2021, 2023–2024, 2026');
});
