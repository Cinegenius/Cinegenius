import test from 'node:test';
import assert from 'node:assert/strict';
import {appendCatalogPhoto, changePhotoCategory, changeDefaultCategory, matchesPhotoDraft, photoDescription, photoSaveRequest, photoSpecs, restoreCatalogPhotos} from './company-catalog-photos.ts';
import {validFormDraftData} from './form-draft.ts';
import {catalogRowCsv, parseCatalogCsv} from './company-catalog.ts';

const company='20000000-0000-4000-8000-000000000001';
const id=n=>'30000000-0000-4000-8000-'+String(n).padStart(12,'0');
const image=n=>'/api/media/owner/'+String(n).padStart(32,'0')+'.webp';
const blank=()=>({separate:false,category:'kostuem-kleidung',mode:'rent',currency:'EUR',rows:[]});
const add=(value,i)=>appendCatalogPhoto(value,image(i),id(i));
const defaultLabel=key=>key;
test('a multi-view garment keeps its own lead photo, order, titles and bounded gallery',()=>{
 let value=add(blank(),1);
 value.rows[0].name='Mantel';
 for(let i=2;i<21;i++)value=add(value,i);
 assert.equal(value.rows.length,1);
 assert.equal(value.rows[0].id,id(1));
 assert.equal(value.rows[0].name,'Mantel');
 assert.deepEqual(value.rows[0].images,Array.from({length:12},(_,i)=>image(i+1)));
});

test('separate items get stable ids and defaults, explicit categories survive a batch change',()=>{
 let value={...blank(),separate:true};
 for(let i=1;i<35;i++)value=add(value,i);
 assert.equal(value.rows.length,30);
 assert.deepEqual(value.rows.map(r=>r.id),Array.from({length:30},(_,i)=>id(i+1)));
 value.rows[0]=changePhotoCategory(value.rows[0],'requisiten-hand');
 value.rows[1].specs={size:'40',color:'blue',quantity:'2'};
 const changed=changeDefaultCategory(value,'licht-quellen');
 assert.equal(changed.rows[0].category,'requisiten-hand');
 assert.equal(changed.rows[1].category,'licht-quellen');
 assert.deepEqual(changed.rows[1].specs,{quantity:'2'});
 assert.equal(changed.rows[1].images[0],image(2));
 assert.ok(photoSpecs('licht-quellen').includes('power'));
 assert.ok(photoSpecs('kamera-objektive').includes('mount'));
 assert.ok(photoSpecs('requisiten-hand').includes('dimensions'));
 assert.ok(photoSpecs('medizin-moebel').includes('era'),'medical set dressing is part of props');
 assert.ok(photoSpecs('kostuem-kleidung').includes('size'));
});

test('recovery rejects foreign photos, malformed ids, unrecognized specs, unsafe values and oversized batches',()=>{
 const base=blank(),saved=add(base,1);
 assert.deepEqual(restoreCatalogPhotos(base,saved,'owner'),saved);
 assert.equal(restoreCatalogPhotos(base,saved,'other'),base);
 for(const change of [{images:['https://example.test/x']},{images:[]},{images:[image(1),image(1)]},
  {images:[image(1).replace('/owner/','/avatars/owner/')]},{id:'not-uuid'},{specs:{mount:'wrong-kind'}},{category:'invalid'},{name:'x'.repeat(201)}]){
  assert.equal(restoreCatalogPhotos(base,{...saved,rows:[{...saved.rows[0],...change}]},'owner'),base);
 }
 assert.equal(restoreCatalogPhotos(base,{...saved,separate:true,rows:[saved.rows[0],saved.rows[0]]},'owner'),base);
 assert.equal(restoreCatalogPhotos(base,{...saved,rows:Array(32).fill(saved.rows[0])},'owner'),base);
 let largest={...blank(),separate:true};
 for(let i=0;i<30;i++)largest=add(largest,i);
 for(const row of largest.rows){
  row.name='服'.repeat(200);row.description='服'.repeat(500);
  for(const key of photoSpecs(row.category))row.specs[key]='服'.repeat(80);
 }
 assert.ok(validFormDraftData(largest));
});

test('the draft payload passes the existing catalogue parser with visible garment specs and no publication fields',()=>{
 const value=add(blank(),1),row=value.rows[0];
 row.name='Mantel';row.description=' Leder, gefüttert ';row.specs={size:'38',color:'Rot',era:'70er',quantity:'2'};
 assert.equal(photoDescription(row,defaultLabel),'Leder, gefüttert\nsize 38 · color Rot · era 70er');
 const request=photoSaveRequest(company,'owner',value,row,defaultLabel);
 assert.deepEqual(Object.keys(request),['action','company_id','account','id','revision','values']);
 assert.equal(request.action,'save');assert.equal(request.revision,null);
 const v=request.values;
 const parsed=parseCatalogCsv(catalogRowCsv([v.reference,v.name,v.category,v.mode,v.currency,v.rent_price,v.sale_price,v.unit,v.quantity,v.brand,v.model,v.description]));
 assert.deepEqual(parsed.issues,[]);
 const saved={...parsed.rows[0],images:v.images,id:request.id,company_id:company,moderation_status:'draft',published:false};
 assert.equal(matchesPhotoDraft(saved,request),true);
 for(const change of [{company_id:id(2)},{name:'other'},{images:[image(2)]},{published:true},{moderation_status:'pending'}])assert.equal(matchesPhotoDraft({...saved,...change},request),false);
});

test('the company editor only mounts options for the chosen area and remembers the article’s own category',async()=>{
 const [{readFileSync},{createRequire},{default:ts},{default:React},{renderToStaticMarkup},catalog,photos,taxonomy]=await Promise.all([
  import('node:fs'),import('node:module'),import('typescript'),import('react'),import('react-dom/server'),
  import('./company-catalog.ts'),import('./company-catalog-photos.ts'),import('./marketplaceCategories.ts'),
 ]);
 const require=createRequire(import.meta.url);
 const code=ts.transpileModule(readFileSync(new URL('../components/companies/CompanyCatalogCategory.tsx',import.meta.url),'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX},
 }).outputText;
 const query = new URLSearchParams('tab=catalog');
 const mocks={'next/navigation':{useSearchParams:()=>query},'next-intl':{useTranslations:()=>key=>key},'@/lib/company-catalog':catalog,'@/lib/company-catalog-photos':photos,
  '@/lib/marketplaceCategories':taxonomy,'./CompanyCatalogMapping':{catalogCategoryTitle:id=>id}};
 const mod={exports:{}};
 new Function('require','exports',code)(name=>mocks[name]??require(name),mod.exports);
 const render=(value,categories=[])=>renderToStaticMarkup(React.createElement(mod.exports.default,{value,categories,change:()=>{}}));
 const wardrobe=render('', ['kostuem-kleidung','kostuem-accessoires']);
 assert.match(wardrobe,/value="kostuem-kleidung"/);assert.match(wardrobe,/value="kostuem-accessoires"/);
 assert.doesNotMatch(wardrobe,/value="(?:licht|strom|kamera|requisiten)-/);
 const mixed=render('', ['kostuem-kleidung','licht-quellen']);
 assert.doesNotMatch(mixed,/value="(?:kostuem|licht)-/);
 const costume=render('kostuem-accessoires',['licht-quellen']);
 assert.match(costume,/value="kostuem-accessoires" selected/);assert.doesNotMatch(costume,/value="licht-/);
 const props=render('medizin-moebel');
 assert.match(props,/value="requisiten-hand"/);assert.doesNotMatch(props,/value="licht-/);
 const technical=render('licht-quellen',['kostuem-kleidung']);
 assert.match(technical,/value="licht-quellen"/);assert.doesNotMatch(technical,/value="kostuem-/);
 assert.match(render('old-stock'),/value="old-stock" selected/);
 query.set('department','requisiten');
 assert.match(render(''),/value="props" selected/);
 assert.match(render('licht-quellen'),/value="licht-quellen" selected/);
 assert.match(render('', ['kostuem-kleidung']),/value="costume" selected/);
 query.set('department','licht');
 const equipment = render('');
 assert.match(equipment,/value="equipment" selected/);
 assert.ok(equipment.indexOf('value="licht-quellen"') < equipment.indexOf('value="kamera-'));
 assert.doesNotMatch(equipment,/value="licht-quellen" selected/);
 for (const id of ['unbekannt', 'dienstleistungen']) {
   query.set('department', id);
   assert.doesNotMatch(render(''), /value="(?:equipment|costume|props)" selected/);
 }
});
