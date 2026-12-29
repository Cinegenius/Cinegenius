import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setImmediate as turn} from 'node:timers/promises';
import * as jsx from 'react/jsx-runtime';
import ts from 'typescript';
import {isServiceCsv} from './company-service-import.ts';
import * as catalog from './company-catalog.ts';
import {decodeCatalogFile} from './company-catalog-file.ts';

const source=readFileSync(new URL('../components/companies/CompanyCatalogManager.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{
 target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,
}}).outputText;
const nodes=n=>!n||typeof n!=='object'?[]:Array.isArray(n)?n.flatMap(nodes):[n,...nodes(n.props?.children)];

// Render the real catalog and invoke its handlers. No effects, live account or network.
function fixture({canEdit=true,showMapInvite=true}={}){
 const slots=[],requests=[];
 let cursor=0;
 const react={
  useState(initial){const i=cursor++;slots[i]??={value:initial};return[slots[i].value,next=>{slots[i].value=typeof next==='function'?next(slots[i].value):next;}];},
  useRef(initial){return slots[cursor++]??={current:initial};},useEffect(){},
 };
 const imports={
  react,'react/jsx-runtime':jsx,'@clerk/nextjs':{useAuth:()=>({userId:'own'})},
  'next-intl':{useTranslations:()=>k=>k},'next/link':{default:'Link'},'lucide-react':{MapPin:'MapPin'},
  './CompanyCatalogEditor':{default:'Editor'},'./CompanyCatalogPhotos':{default:'Photos'},'@/components/MediaImage':{default:'MediaImage'},
  './CompanyServiceImport':{default:'ServiceImport'},'@/lib/company-service-import':{isServiceCsv},'./CompanyCatalogMapping':{},'@/lib/company-catalog-mapping':{},
  '@/components/CurrencySelect':{},'@/components/OfferModerationStatus':{},'@/lib/marketplaceCategories':{DEPARTMENTS:[]},
  '@/lib/company-catalog':catalog,'@/lib/company-catalog-file':{decodeCatalogFile},
 };
 const transport=async(url,init)=>{
  assert.equal(url,'/api/company-catalog');
  requests.push(JSON.parse(init.body));
  return Response.json({revision:'own',created:1,updated:0,unchanged:0,ignored:[],sample:[]});
 };
 const mod={exports:{}};
 new Function('require','exports','fetch','window',compiled)(n=>{
  assert.ok(Object.hasOwn(imports,n),n);return imports[n];
 },mod.exports,transport,{requestAnimationFrame:fn=>fn()});
 const wrapped=mod.exports.default({companyId:'own & co',slug:'own',canEdit,showMapInvite});
 function render(){cursor=0;return nodes(wrapped.type(wrapped.props));}
 return {
  requests,render,
  invite:()=>render().find(n=>n.type==='Link'&&n.props.children==='mapSettings'),
  click:label=>render().find(n=>n.type==='button'&&n.props.children===label).props.onClick(),
 };
}

test('only editable companies with a disabled primary map see a company-specific settings link',()=>{
 for(const canEdit of [true,false])for(const showMapInvite of [true,false]){
  const f=fixture({canEdit,showMapInvite});
  assert.equal(f.invite()?.props.href,canEdit&&showMapInvite?'/company-setup?company_id=own%20%26%20co&focus=map':undefined);
  assert.deepEqual(f.requests,[]);
 }
});

test('individual entry hides the link until saved without making a permission request',()=>{
 const f=fixture();
 f.click('newItem');
 assert.equal(f.invite(),undefined);
 f.render().find(n=>n.type==='Editor').props.onSaved();
 assert.ok(f.invite());
 assert.deepEqual(f.requests,[]);
});

test('photo entry is scoped to an editable company and never triggers review or listing writes from the manager',()=>{
 const readOnly=fixture({canEdit:false});
 assert.equal(readOnly.render().some(n=>n.props?.children==='FundusCompany.start'),false);
 const f=fixture();
 f.click('FundusCompany.start');
 const panel=f.render().find(n=>n.type==='Photos');
 assert.equal(panel.props.companyId,'own & co');
 assert.equal(panel.props.account,'own');
 assert.equal(f.invite(),undefined);
 panel.props.onSaved(false);
 assert.ok(f.render().some(n=>n.type==='Photos'));
 panel.props.onSaved(true);
 assert.equal(f.render().some(n=>n.type==='Photos'),false);
 assert.ok(f.invite());
 assert.deepEqual(f.requests,[]);
});

test('CSV preview retains its draft and the invitation returns after separate import confirmation',async()=>{
 const f=fixture();
 const file=new File([catalog.catalogTemplate()],'catalog.csv');
 f.render().find(n=>n.props?.type==='file').props.onChange({currentTarget:{files:[file]}});
 assert.equal(f.invite(),undefined);
 await turn();
 assert.equal(f.invite(),undefined);
 await f.click('importSave');
 await turn();
 assert.ok(f.invite());
 assert.deepEqual(f.requests.map(r=>r.action),['preview','import']);
 assert.ok(f.requests.every(r=>r.company_id==='own & co'&&!('location_settings' in r)));
});

test('the original equipment upload routes a service sheet to local review without sending it',async()=>{
 const f=fixture();
 const file=new File(['reference;name;category;currency;rent_price;unit\nAA;Storyboard;Creative Development;ZAR;450;project'],'services.csv');
 f.render().find(n=>n.props?.type==='file').props.onChange({currentTarget:{files:[file]}});
 await turn();
 assert.deepEqual(f.requests,[]);
 assert.equal(f.render().find(n=>n.type==='ServiceImport').props.initial.text,await file.text());
});
