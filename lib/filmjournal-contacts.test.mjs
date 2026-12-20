import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync} from 'node:fs';
import {filmjournalPrimaryOccupation,filmjournalOccupationLabel,filmjournalDepartmentLabel,groupFilmjournalContacts,sortFilmjournalContacts} from './filmjournal-contacts.ts';
import {occupationCatalogue,occupationReference} from './primary-occupation.ts';
import {taxonomyLabel} from './departments.ts';
import {translatorFor} from './i18n-test-fixture.mjs';

const main=occupationCatalogue.find(o=>o.departmentId==='kamera');
const secondary=occupationCatalogue.find(o=>o.departmentId==='regie');
const contact=(id,name,primary=main)=>Object.freeze({friendship_id:'f-'+id,user_id:id,display_name:name,profile_visible:true,primary_occupation:occupationReference(primary),occupation_ids:primary?[primary.roleId]:[],role:'ADMIN'});
const locales=readdirSync(new URL('../messages/',import.meta.url)).filter(x=>x.endsWith('.json')).map(x=>x.slice(0,-5));

for(const locale of locales)test(`${locale}: canonical primary departments and names use localized alphabetic ordering with stable identities`,()=>{
 const ui=translatorFor(locale),rows=Object.freeze([contact('z','Zoe'),contact('b','alex'),contact('a','Alex'),contact('r','Änne',secondary),contact('u','Missing',null)]);
 const before=JSON.stringify(rows),groups=groupFilmjournalContacts(rows,locale,ui,ui('JobsRefresh.unspecified'));
 const collator=new Intl.Collator(locale,{usage:'sort',sensitivity:'base'});
 assert.equal(groups.length,3);assert.deepEqual(groups.find(g=>g.id===main.departmentId).contacts.map(x=>x.user_id),['a','b','z']);
 for(let i=1;i<groups.length;i++)assert.ok(collator.compare(groups[i-1].label,groups[i].label)<=0);
 assert.equal(groups.find(g=>g.id===main.departmentId).label,taxonomyLabel(main.departmentLabel,ui));
 assert.equal(filmjournalDepartmentLabel(rows[0],ui),taxonomyLabel(main.departmentLabel,ui));
 assert.equal(groups.find(g=>g.id==='unassigned').contacts[0].user_id,'u');
 assert.equal(filmjournalOccupationLabel(rows[0],ui),taxonomyLabel(main.label,ui));
 assert.equal(JSON.stringify(rows),before);assert.equal(new Set(groups.flatMap(g=>g.contacts.map(x=>x.friendship_id))).size,rows.length);
});

test('missing, hidden, invalid and multiple occupations never infer a primary from roles or array order',()=>{
 const valid=contact('a','A');
 for(const delta of [
  {primary_occupation:null}, {primary_occupation:undefined}, {profile_visible:false}, {profile_visible:undefined},
  {occupation_ids:undefined}, {occupation_ids:[]}, {occupation_ids:[secondary.roleId]},
  {primary_occupation:{roleId:main.roleId,departmentId:secondary.departmentId}},
  {primary_occupation:{roleId:'admin',departmentId:'access'},occupation_ids:['admin']},
  {primary_occupation:null,occupation_ids:[secondary.roleId,main.roleId],display_positions:['Kamera','Regie']},
 ])assert.equal(filmjournalPrimaryOccupation({...valid,...delta}),null,JSON.stringify(delta));
 assert.equal(filmjournalPrimaryOccupation({...valid,occupation_ids:[secondary.roleId,main.roleId]}).roleId,main.roleId);
});

test('Homies copy sorting has deterministic case/accent ties and leaves original message ordering intact',()=>{
 const messages=Object.freeze([contact('m','Mara'),contact('j','Jona'),contact('l','Lea'),contact('n','Noah'),contact('a','Alex')]);
 assert.deepEqual(sortFilmjournalContacts(messages,'de').map(x=>x.display_name),['Alex','Jona','Lea','Mara','Noah']);
 assert.deepEqual(messages.map(x=>x.display_name),['Mara','Jona','Lea','Noah','Alex']);
 const ties=[contact('b','áléx'),contact('a','Alex')];
 assert.deepEqual(sortFilmjournalContacts(ties,'de').map(x=>x.user_id),['a','b']);
 assert.deepEqual(sortFilmjournalContacts([...ties].reverse(),'de').map(x=>x.user_id),['a','b']);
 const identityTie=[{...ties[1],friendship_id:'z'},{...ties[1],friendship_id:'a'}];
 assert.deepEqual(sortFilmjournalContacts(identityTie,'de').map(x=>x.friendship_id),['a','z']);
});

test('locale-specific collation and occupation wording are retained without changing canonical group identity',()=>{
 const rows=[contact('a','Änne'),contact('z','Zoe')];
 assert.deepEqual(sortFilmjournalContacts(rows,'de').map(x=>x.user_id),['a','z']);
 assert.deepEqual(sortFilmjournalContacts(rows,'sv').map(x=>x.user_id),['z','a']);
 for(const occupationForm of ['standard','masculine','feminine','neutral']) {
  const row={...rows[0],occupationForm};
  assert.equal(filmjournalOccupationLabel(row,translatorFor('de')),taxonomyLabel(main.label,translatorFor('de'),occupationForm));
  assert.equal(groupFilmjournalContacts([row],'de',translatorFor('de'),'Missing')[0].id,main.departmentId);
 }
});

test('different primary jobs in one canonical department merge; secondary jobs do not duplicate contacts',()=>{
 const otherCamera=occupationCatalogue.find(o=>o.departmentId===main.departmentId&&o.roleId!==main.roleId);
 const rows=Object.freeze([
  {...contact('z','Zoe',otherCamera),occupation_ids:[secondary.roleId,otherCamera.roleId]},
  contact('a','Alex',main),contact('n','Noah',secondary),
 ]);
 const before=JSON.stringify(rows),groups=groupFilmjournalContacts(rows,'de',translatorFor('de'),'Missing');
 assert.equal(groups.length,2);
 assert.deepEqual(groups.find(g=>g.id==='kamera').contacts.map(c=>c.user_id),['a','z']);
 assert.deepEqual(groups.find(g=>g.id==='regie').contacts.map(c=>c.user_id),['n']);
 assert.equal(groups.flatMap(g=>g.contacts).length,rows.length);
 assert.equal(JSON.stringify(rows),before);
});

test('reference contacts use existing central department labels, never local job-to-heading aliases',()=>{
 const rows=['ton','regie','kamera','post','art'].map((id,i)=>contact(String(i),id,occupationCatalogue.find(o=>o.departmentId===id)));
 const groups=groupFilmjournalContacts(rows,'de',translatorFor('de'),'Missing');
 assert.deepEqual(groups.map(g=>[g.id,g.label]),[
  ['art','Art Department'],['kamera','Kamera'],['post','Postproduktion'],['regie','Regie'],['ton','Ton'],
 ]);
});

test('department display still requires a visible valid primary; department arrays and access roles cannot invent one',()=>{
 const valid=contact('a','Alex');
 const rows=[
  {...valid,user_id:'missing',primary_occupation:null,department_ids:['kamera'],role:'ADMIN'},
  {...valid,user_id:'hidden',profile_visible:false},
  {...valid,user_id:'mismatch',primary_occupation:{departmentId:'regie',roleId:main.roleId}},
  {...valid,user_id:'unselected',occupation_ids:[secondary.roleId]},
 ];
 for(const row of rows)assert.equal(filmjournalDepartmentLabel(row,translatorFor('de')),'');
 const groups=groupFilmjournalContacts(rows,'de',translatorFor('de'),'Missing');
 assert.equal(groups.length,1);assert.equal(groups[0].id,'unassigned');assert.equal(groups[0].label,'Missing');
 assert.equal(groups[0].contacts.length,4);
});
