import * as schoolSubjects from './school-subjects.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {createClient} from '@supabase/supabase-js';
import * as schools from './schools.ts';
import {validFormDraftKey,mergeFormDraft} from './form-draft.ts';
const require=createRequire(import.meta.url);
function load(file,mocks){const out=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};new Function('require','module','exports',out)(n=>Object.hasOwn(mocks,n)?mocks[n]:require(n),mod,mod.exports);return mod.exports;}
const course={id:'course-1',title:'Camera',kind:'degree',duration:'3 years',languages:'English',qualification:'BA',format:'onsite',applicationUrl:'https://example.com/apply'};
test('school description and original languages survive normalization, while active URL payloads and duplicate course identities fail',()=>{
 const details={...schools.emptySchool(),subjects:'  Cámara · تصوير  ',courses:[course],images:['/image','/image']};
 assert.equal(schools.parseSchool(details).subjects,'Cámara · تصوير');assert.deepEqual(schools.parseSchool(details).images,['/image']);
 for(const url of ['javascript:alert(1)','data:text/html,bad','https://user:password@example.com','file:///tmp/example'])assert.equal(schools.parseSchool({...details,showreel:url}),undefined);
 assert.equal(schools.parseSchool({...details,courses:[course,course]}),undefined);
 assert.equal(schools.parseSchool({...details,images:Array.from({length:9},(_,i)=>'/'+i)}),undefined);
 assert.equal(schools.parseSchool({...details,cover:'/9',images:Array.from({length:8},(_,i)=>'/'+i)}),undefined);
 assert.equal(schools.parseSchool({...details,courses:[{...course,title:'  '}]}),undefined);
 assert.equal(schools.parseSchool(null),null);assert.equal(schools.parseSchool({topics:['education']}),undefined);
});
test('school and organization creation have different private recovery keys and nested course recovery keeps new defaults',()=>{
 assert.equal(validFormDraftKey('organization:school-new'),true);assert.equal(validFormDraftKey('organization:new'),true);
 assert.equal(validFormDraftKey('organization:school-another-member'),false);
 const restored=mergeFormDraft({schoolDetails:schools.emptySchool()},{schoolDetails:{subjects:'Film',courses:[course]}});
 assert.equal(restored.schoolDetails.cover,'');assert.equal(restored.schoolDetails.courses[0].title,'Camera');
});
function directoryFixture({failPage=0}={}){
 const calls=[],rows=Array.from({length:1101},(_,i)=>({id:String(i).padStart(6,'0'),slug:'school-'+i,name:'School '+i,kind:'academy',subjects:'Camera',place_country_code:i%2?'MX':'DE',logo_url:null,city:null,cover:''}));
 const db=createClient('https://synthetic.invalid','test-only',{auth:{persistSession:false},global:{fetch:async(input)=>{
  const url=new URL(input);calls.push(url);assert.equal(url.pathname,'/rest/v1/organizations');assert.equal(url.searchParams.get('moderation_status'),'eq.approved');assert.equal(url.searchParams.get('school_details'),'not.is.null');
  assert.equal(url.searchParams.get('order'),'id.asc');assert.ok(!url.searchParams.get('select').includes('responsible'));assert.ok(!url.searchParams.get('select').includes('owner'));assert.ok(!url.searchParams.get('select').includes('courses'));
  if(failPage && calls.length>=failPage)return new Response('{"code":"FAIL"}',{status:503,headers:{'content-type':'application/json'}});
  const after=url.searchParams.get('id')?.replace('gt.','')??'';
  return new Response(JSON.stringify(rows.filter(r=>r.id>after).slice(0,100)),{headers:{'content-type':'application/json'}});
 }}});
 const mocks={'server-only':{},'@/lib/db':{db},'./schools':schools,'./school-subjects':schoolSubjects,'@/lib/organization-entry-browser':{},'@/lib/organization-access':{}};
 mocks['@/lib/organization-entry-browser-server']=load('./organization-entry-browser-server.ts',mocks);
 return {calls,reader:load('./school-directory.ts',mocks).schoolDirectory};
}
test('public school index uses explicit approval and keyset pages beyond provider caps without private fields',async()=>{
 const f=directoryFixture();const rows=await f.reader();assert.equal(rows.length,1101);assert.equal(new Set(rows.map(r=>r.id)).size,1101);assert.equal(f.calls.length,13);
});
test('school reader never presents a partial failed catalogue as an empty or complete result',async()=>{await assert.rejects(directoryFixture({failPage:2}).reader());});
test('disciplines are controlled, multiple and stable; old school payloads are still accepted',()=>{
 const input={...schools.emptySchool(),subjectIds:['film-music','cinematography','film-music']};
 assert.deepEqual(schools.parseSchool(input).subjectIds,['cinematography','film-music']);
 for(const value of ['camera',null,['camerra'],['cinematography',12]])assert.equal(schools.parseSchool({...input,subjectIds:value}),undefined);
 const old={...schools.emptySchool()};delete old.subjectIds;assert.equal(schools.parseSchool(old).subjectIds,undefined);
});
test('search handles accents, common names and one typo without reclassifying institutions',()=>{
 const label=id=>id;
 const camera={name:'École des arts',city:'México',subjects:'',subjectIds:['cinematography']};
 for(const q of ['kammera','KAMERA','kameraschule','cinematography','CÁMARA','ecole mexico','camera mexico'])assert.ok(schoolSubjects.schoolMatchesSearch(camera,q,label),q);
 const music={...camera,subjectIds:['film-music']};assert.equal(schoolSubjects.schoolMatchesSearch(music,'camera',label),false);
 assert.ok(schoolSubjects.schoolMatchesSearch(music,'filmmusik',label));
 const tv={...camera,subjectIds:['television','broadcast']};assert.ok(schoolSubjects.schoolMatchesSearch(tv,'TV',label));assert.ok(schoolSubjects.schoolMatchesSearch(tv,'fernsehn',label));
 assert.equal(schoolSubjects.schoolMatchesSearch({...camera,subjectIds:[]},'camera',label),false);
 assert.equal(schoolSubjects.schoolMatchesSearch(camera,'not a school match',label),false);
});

test('rigging schools can save multiple disciplines and are found despite a search typo',()=>{
 const parsed=schools.parseSchool({...schools.emptySchool(),subjectIds:['rigging','lighting','rigging']});
 assert.deepEqual(parsed.subjectIds,['lighting','rigging']);
 const row={name:'Training centre',city:'Berlin',subjects:'',subjectIds:parsed.subjectIds};
 for(const query of ['rigging','Riggingschule','riging','traversen','rigging berlin'])assert.ok(schoolSubjects.schoolMatchesSearch(row,query,id=>id),query);
 assert.equal(schoolSubjects.schoolMatchesSearch({...row,subjectIds:['lighting']},'rigging',id=>id),false);
});

test('directory agenda reads only approved opening schools, validates deep links and keeps three forthcoming courses', async () => {
  const cards = [{id:'a',slug:'studio'},{id:'b',slug:'film'}];
  const calls = [];
  const db = createClient('https://synthetic.invalid','test-only',{auth:{persistSession:false},global:{fetch:async input=>{
    const url = new URL(input);
    calls.push(url);
    assert.equal(url.searchParams.get('id'),'in.(a,b)');
    assert.equal(url.searchParams.get('moderation_status'),'eq.approved');
    assert.equal(url.searchParams.get('select'),'id,courses:school_details->courses');
    const at = (id,start)=>({...course,id,start});
    return Response.json([
      {id:'a',courses:[at('past','2026-12-31'),at('third','2027-01-30'),at('today','2027-01-01'),at('undated','')]},
      {id:'b',courses:[at('second','2027-01-06'),at('later','2027-08-21')]},
      {id:'other',courses:[at('wrong-school','2027-01-02')]}
    ]);
  }}});
  const {schoolAgenda} = load('./school-directory.ts',{'server-only':{},'@/lib/db':{db},'@/lib/organization-entry-browser-server':{},'./schools':schools,'./school-subjects':schoolSubjects});
  assert.deepEqual(await schoolAgenda([]),[]);
  const list=await schoolAgenda(cards,'2027-01-01');
  assert.deepEqual(list.map(item=>[item.school.slug,item.id]),[['studio','today'],['film','second'],['studio','third']]);
  assert.equal(calls.length,1);
  assert.ok(!JSON.stringify(list).includes('applicationUrl'));
});
