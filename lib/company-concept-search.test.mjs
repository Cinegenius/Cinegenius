import test from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import {readFileSync} from 'node:fs';
import {COMPANY_CATEGORY_BY_ID,companyCategoryMatchesQuery} from './companyCategories.ts';
import {taxonomyLabel} from './departments.ts';
import {translatorFor} from './i18n-test-fixture.mjs';
import {SUPPORTED_LOCALES} from './i18n/locales.ts';

const source=ts.createSourceFile('route.ts',readFileSync(new URL('../app/api/companies/route.ts',import.meta.url),'utf8'),ts.ScriptTarget.Latest,true);
const get=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name.text==='GET');
const code=ts.transpileModule(get.getText(source),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const rows=['concept-art','concept-design','concept-illustration','onlinemedien','color-grading'].map((category,i)=>({id:String(i),name:'Studio '+i,description:'',city:'',services:[],categories:[category]}));
for(const locale of SUPPORTED_LOCALES)test(`${locale}: actual public company GET finds localized concept and grading categories and keeps explicit filters`,async()=>{
  const t=translatorFor(locale),module={exports:{}};
  const deps={getResponseTranslations:async()=>t,getLocale:async()=>locale,getDirectoryCompanies:async()=>structuredClone(rows),matchesBrowsePlace:()=>true,animalCompanySearchText:()=>'',placeSearchMatches:()=>false,isCateringSearchQuery:()=>false,CATERING_COMPANY_CATEGORY:{id:'catering-setverpflegung'},COMPANY_CATEGORY_BY_ID,companyCategoryMatchesQuery,taxonomyLabel,NextResponse:{json:(body,options)=>({body,status:options?.status??200})}};
  new Function(...Object.keys(deps),'exports',code)(...Object.values(deps),module.exports);
  const run=(q,category='')=>module.exports.GET({nextUrl:new URL('https://example.invalid/api/companies?'+new URLSearchParams({q,category}))});
  for(const id of ['concept-art','concept-design','concept-illustration','color-grading']){
    const result=await run(t(`CompanyDirections.categories.${id}`),id);
    assert.equal(result.status,200);assert.equal(result.body.data.length,1);assert.deepEqual(result.body.data[0].categories,[id]);
  }
  for(const term of ['Color Grading','Colour Grading','Finishing','DI','Colourist']){
    const filtered=await run(term,'color-grading');
    assert.deepEqual(filtered.body.data.map(row=>row.id),['4']);
  }
  assert.equal((await run('Konzeptdesign')).body.data[0].id,'1');
  assert.equal((await run('Konzeptdesign','onlinemedien')).body.data.length,0);
  assert.equal((await run('unrelated-query')).body.data.length,0);
});
