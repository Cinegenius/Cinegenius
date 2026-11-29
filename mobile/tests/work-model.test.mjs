import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { ANALYSIS_LOCALES, projectList, personFacts, validatePages, boundResult } from '../src/work/model.mjs';
import { validatePersonalDispoRequest } from '../../lib/native-genie-core/personal/personal-dispo-strict-core.mjs';

test('local project search includes files and notes without exposing archived work', () => {
  const projects = [{ id:'a', title:'First', notes:'Madrid', archived:false, updatedAt:1, documents:[] },
    { id:'b', title:'Second', notes:'', archived:true, updatedAt:3, documents:[{title:'Berlin PDF'}] },
    { id:'c', title:'Third', notes:'', archived:false, updatedAt:2, documents:[{title:'Berlin PDF'}] }];
  assert.deepEqual(projectList({projects}).map(p=>p.id), ['c','a']);
  assert.deepEqual(projectList({projects},{query:'berlin'}).map(p=>p.id), ['c']);
  assert.deepEqual(projectList({projects},{query:'berlin',archived:true}).map(p=>p.id), ['b']);
  assert.equal(projectList({projects},{query:'madrid'})[0].id,'a');
});
test('personal view preserves general/unit/unclear instructions and exact department evidence', () => {
  const audience=(kind,personIDs=[],departments=[])=>({kind,personIDs,departments});
  const day={people:[{id:'a',name:'Alex',department:'Camera'},{id:'b',name:'Alex',department:'Light'}],
    times:[{id:1,audience:audience('people',['a'])},{id:2,audience:audience('people',['b'])},
      {id:3,audience:audience('departments',[],['Camera'])},{id:4,audience:audience('departments',[],['Light'])},
      {id:5,audience:audience('general')},{id:6,audience:audience('units')},{id:7,audience:audience('unclear')}],locations:[],notes:[],contacts:[]};
  assert.deepEqual(personFacts(day,'a').map(r=>r.id),[1,3,5,6,7]);
  assert.deepEqual(personFacts(day,'unknown'),[]);
  assert.equal(personFacts(day,'').length,7);
});
test('extracted text limits and source identity match actual server admission', () => {
  const pages=validatePages([{number:1,text:'SYNTHETIC CALL SHEET\n08:00 Start'}]);
  const source=Buffer.from(pages[0].text),document={id:'00000000-0000-4000-8000-000000000001',title:'Synthetic',sha256:createHash('sha256').update(source).digest('hex'),pages};
  for(const locale of ANALYSIS_LOCALES) assert.equal(validatePersonalDispoRequest({schemaVersion:1,locale,document}).document,document);
  assert.throws(()=>validatePersonalDispoRequest({schemaVersion:1,locale:'ja',document}));
  assert.throws(()=>validatePages([{number:2,text:'text'}]));
  assert.throws(()=>validatePages([{number:1,text:' '}]),/no_text/);
  assert.throws(()=>validatePages([{number:1,text:'x'.repeat(100001)}]),/too_large/);
  assert.equal(boundResult({schemaVersion:1,documentID:document.id,sourceSHA256:document.sha256,days:[]},document),true);
  assert.equal(boundResult({schemaVersion:1,documentID:document.id,sourceSHA256:'0'.repeat(64),days:[]},document),false);
});
test('all canonical languages have the same complete Work copy', async () => {
  const locales=['de','en','es','it','cs','hu','nl','nl-BE','sv','fr','pl','pt-PT','zh-Hans','ja','ko','ru','uk'];
  let keys;
  for(const locale of locales){
    const catalog=JSON.parse(await readFile(new URL(`../../messages/${locale}.json`,import.meta.url)));
    const entries=Object.entries(catalog.NativeAndroidWork);assert.equal(entries.length,40);
    assert.ok(entries.every(([,value])=>typeof value==='string'&&value.trim()));
    keys??=entries.map(([key])=>key).sort();assert.deepEqual(entries.map(([key])=>key).sort(),keys);
  }
});
