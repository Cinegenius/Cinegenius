import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG_COLUMNS,COMPANY_CATALOG_FILE_BYTES,parseCatalogCsv} from './company-catalog.ts';
import {applyCatalogMapping,inspectCatalogMapping} from './company-catalog-mapping.ts';

const empty={headers:[],available:[],categories:[]};
const parse=(csv,mode='rent')=>parseCatalogCsv(csv,undefined,{mode,currency:'EUR'});
const change=(index,target)=>({index,target});

test('missing required titles suppress category suggestions until their exact columns are confirmed',()=>{
 const input='Identifiant;Description;Libellé;Catégorie;Prix location;Qté;Extra\n0009;"texte; source";Zoom;Famille rare;12,50;004;autre';
 const scan=inspectCatalogMapping(input);
 assert.deepEqual(scan.headers,[{index:0,label:'Identifiant'},{index:2,label:'Libellé'},{index:5,label:'Qté'},{index:6,label:'Extra'}]);
 assert.deepEqual(scan.available,CATALOG_COLUMNS.filter(x=>!['description','category','rent_price'].includes(x)));
 assert.deepEqual(scan.categories,[]);
 assert.throws(()=>applyCatalogMapping(input,'category',[change(0,'kamera-objektive')]));
 const reviewed=applyCatalogMapping(input,'header',[change(5,'quantity'),change(0,'reference'),change(2,'name')]);
 assert.equal(reviewed,'reference;Description;name;Catégorie;Prix location;quantity;Extra\n'+input.split('\n')[1]);
 const after=inspectCatalogMapping(reviewed);
 assert.deepEqual(after.headers,[{index:6,label:'Extra'}]);
 assert.deepEqual(after.categories,['Famille rare']);
 const complete=applyCatalogMapping(reviewed,'category',[change(0,'kamera-objektive')]);
 const parsed=parse(complete);
 assert.deepEqual(parsed.issues,[]);
 assert.deepEqual(parsed.ignored,['Extra']);
 assert.deepEqual(parsed.rows[0],{
  catalog_reference:'0009',name:'Zoom',description:'texte; source',category:'kamera-objektive',
  catalog_mode:'rent',price_day:12.5,catalog_sale_price:null,currency:'EUR',quantity:4,brand:null,
  model:null,catalog_rent_unit:'day',price_on_request:false,
 });
 assert.deepEqual(inspectCatalogMapping(input),scan);
});

test('unchanged cells, preamble, blank rows, quotes and separators survive across all CSV dialects',()=>{
 for(const separator of [';',',','\t'])for(const eol of ['\r\n','\n','\r']){
  const prefix='\uFEFF'+eol+' \t'+eol+'sep='+separator+eol+eol;
  const header=['"Ref"','"Product, ""short"""','Catégorie','','Notes','mode','Prix location','Prix vente','quantity','currency','description'];
  const row=['"01-000"','"Écran, ""A""; B"','"Lumières, test"','x','ignored','both','"9,50"','"15,75"','03','CHF','"Suite'+eol+'test"'];
  const input=prefix+header.join(separator)+eol+eol+row.join(separator)+eol;
  const withName=applyCatalogMapping(input,'header',[change(1,'name')]);
  const complete=applyCatalogMapping(withName,'category',[change(0,'licht-quellen')]);
  assert.equal(complete,input.replace(header[1],'name').replace(row[2],'licht-quellen'));
  const parsed=parse(complete);
  assert.deepEqual(parsed.issues,[]);
  assert.deepEqual(parsed.ignored,['#4','Notes']);
  assert.equal(parsed.rows[0].catalog_mode,'both');
  assert.equal(parsed.rows[0].catalog_sale_price,15.75);
  assert.equal(parsed.rows[0].price_day,9.5);
  assert.equal(parsed.rows[0].description,'Suite'+eol+'test');
 }
});

test('a repeated category only changes unresolved rows and preserves title-specific matches',()=>{
 const source=['UGS;Nom;Catégorie','1;Gimbal stabilisé;Non classé','2;Accessoire;Non classé','3;Batterie X;Non classé','4;Accessoire B;Non classé','5;Projecteur;Vidéoprojecteur','6;Optique;kamera-objektive','7;Disque dur;"Autre, Vente"'].join('\n');
 assert.deepEqual(inspectCatalogMapping(source).categories,['Non classé']);
 const fixed=applyCatalogMapping(source,'category',[change(0,'requisiten-hand')]);
 assert.equal(fixed,source.replace('Accessoire;Non classé','Accessoire;requisiten-hand').replace('Accessoire B;Non classé','Accessoire B;requisiten-hand'));
 const result=parse(fixed);
 assert.deepEqual(result.issues,[]);
 assert.deepEqual(result.rows.map(row=>row.category),['grip-gimbal','requisiten-hand','strom-akkus','requisiten-hand','video-other','kamera-objektive','video-speicher']);
 assert.equal(result.rows.at(-1).catalog_mode,'sale');
 assert.deepEqual(inspectCatalogMapping(fixed).categories,[]);
});

test('sale hints survive category mapping independently of all rental defaults and explicit offer modes',()=>{
 const csv='UGS;Nom;Catégorie;Prix vente\n001;Kit;Divers > Vente;29,50\n002;Trépied;Autres kits;\n003;Boîtier;Appareil photo;';
 const result=applyCatalogMapping(csv,'category',[change(0,'kamera-pakete'),change(1,'kamera-stative')]);
 for(const mode of ['rent','sale','both']){
  const parsed=parse(result,mode);
  assert.deepEqual(parsed.issues,[]);
  assert.deepEqual(parsed.rows.map(row=>row.catalog_mode),['sale',mode,mode]);
  assert.equal(parsed.rows[0].catalog_sale_price,29.5);
  const explicit='ref;name;category;mode\n1;Kit;Vente;'+mode;
  const mapped=applyCatalogMapping(explicit,'category',[change(0,'kamera-pakete')]);
  assert.equal(parse(mapped).rows[0].catalog_mode,mode);
 }
});

test('category indices refer to the whole ordered set, even past the first 20 labels',()=>{
 const csv='UGS;Nom;Catégorie\n'+Array.from({length:30},(_,i)=>i+';Kit;Family '+i).join('\n');
 const scan=inspectCatalogMapping(csv);
 assert.equal(scan.categories.length,30);
 assert.equal(scan.categories[24],'Family 24');
 const fixed=applyCatalogMapping(csv,'category',[change(24,'kamera-pakete'),change(3,'kamera-pakete')]);
 assert.equal(fixed,csv.replace('24;Kit;Family 24','24;Kit;kamera-pakete').replace('\n3;Kit;Family 3','\n3;Kit;kamera-pakete'));
});

test('invalid source indices, target aliases, duplicate targets and duplicate changes fail atomically',()=>{
 const csv='SKU;Name;Category;Extra;Custom\na;Article;Misc;1;2\nb;Second;More;3;4';
 for(const edits of [
  [],[change(0,'brand')],[change(3,'name')],[change(3,'ref')],[change(3,'__proto__')],
  [change(3,'brand'),change(4,'brand')],[change(3,'brand'),change(3,'model')],[change(3,'brand'),change(9,'model')],
 ])assert.throws(()=>applyCatalogMapping(csv,'header',edits));
 for(const edits of [
  [change(-1,'kamera-kameras')],[change(1.3,'kamera-kameras')],[change('0','kamera-kameras')],
  [change(2,'kamera-kameras')],[change(0,'kamera-kameras'),change(0,'kamera-medien')],
  [change(0,'Caméra vidéo')],[change(0,'Vente > kamera-kameras')],[change(0,'unknown')],
 ])assert.throws(()=>applyCatalogMapping(csv,'category',edits));
 assert.throws(()=>applyCatalogMapping(csv,'other',[change(0,'kamera-kameras')]));
});

test('unsafe structure never exposes data or permits a partial rewrite',()=>{
 for(const csv of [
  '','a;b;c','name;category\nKit;Group','SKU;ref;Label;Category\n1;2;Kit;Group',
  'SKU;Name;Category\n1;Kit;Group\n2;short','SKU;Name;Category\n1;Kit;Group;more',
  'SKU;Label;Category\n1;Kit;"unterminated','SKU;Label;Category\n1;Kit;NUL\0',
  'SKU;Label;Category\n1;Kit;'+('a'.repeat(12001)),
  'SKU;Label;Category\n'+('1;Kit;x\n'.repeat(5001)),
  'SKU;Label;Category\n'+(' '.repeat(COMPANY_CATALOG_FILE_BYTES)),
 ]){
  assert.deepEqual(inspectCatalogMapping(csv),empty);
  assert.throws(()=>applyCatalogMapping(csv,'header',[change(1,'name')]));
 }
});

test('empty labels are never suggested and later row errors stay anchored after multiline edits',()=>{
 const input='SKU;"A\r\nB";Category;;\n1;Kit;"Contenu\nmultiligne";secret;\n2;Kit;;;\n3;Kit;bad;;';
 const scan=inspectCatalogMapping(input);
 assert.deepEqual(scan.headers,[{index:1,label:'A\r\nB'}]);
 const named=applyCatalogMapping(input,'header',[change(1,'name')]);
 assert.deepEqual(inspectCatalogMapping(named).categories,['Contenu\nmultiligne','bad']);
 const fixed=applyCatalogMapping(named,'category',[change(0,'kamera-pakete')]);
 const parsed=parse(fixed);
 assert.deepEqual(parsed.ignored,['#4']);
 assert.ok(parsed.issues.some(i=>i.row===5&&i.field==='category'&&i.code==='required'));
 assert.ok(parsed.issues.some(i=>i.row===6&&i.field==='category'&&i.code==='invalid'));
});

test('review cannot exceed field or file limits by expanding an otherwise valid source',()=>{
 const multiline='SKU;Name;Category\n1;Kit;"x'+'\n'.repeat(11999)+'"';
 assert.deepEqual(inspectCatalogMapping(multiline).categories,['x']);
 assert.throws(()=>applyCatalogMapping(multiline,'category',[change(0,'kamera-kameras')]),/tooLarge/);
 const row='a;b;c\n';
 const base='SKU;Name;Category\n';
 const padding='\n'.repeat(COMPANY_CATALOG_FILE_BYTES-base.length-row.length);
 const input=base+padding+row;
 assert.throws(()=>applyCatalogMapping(input,'category',[change(0,'kamera-kameras')]),/tooLarge/);
});
