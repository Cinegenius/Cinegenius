import test from 'node:test';import assert from 'node:assert/strict';
import {parseCatalogCsv,catalogTemplate,catalogRowCsv,COMPANY_CATALOG_FILE_BYTES} from './company-catalog.ts';
import {decodeCatalogFile} from './company-catalog-file.ts';
import {applyCatalogMapping,inspectCatalogMapping} from './company-catalog-mapping.ts';
const values=['A','Camera','kamera-kameras','rent','EUR','20','','day','1','','',''];
test('template, German decimal comma and French aliases keep currencies and original text',()=>{
 assert.equal(parseCatalogCsv(catalogTemplate()).issues.length,0);
 // Use the same canonical camera code; never guess a category from foreign free text.
 const p=parseCatalogCsv('référence;nom;categorie;type_offre;devise;prix_location;quantite\nFR-1;Écran;kamera-kameras;location;eur;12,50;3');
 assert.equal(p.issues.length,0);assert.equal(p.rows[0].name,'Écran');assert.equal(p.rows[0].price_day,12.5);assert.equal(p.rows[0].quantity,3);assert.equal(p.rows[0].currency,'EUR');
});
test('quoted separators, escaped quotes and newlines survive unchanged',()=>{
 const v=[...values];v[1]='Camera; "Premium"';v[11]='First\nSecond';const p=parseCatalogCsv(catalogRowCsv(v));assert.deepEqual(p.issues,[]);assert.equal(p.rows[0].name,v[1]);assert.equal(p.rows[0].description,v[11]);
 for(const bad of ['reference,name\nA,"unfinished','reference,name\nA,"ok"junk'])assert.equal(parseCatalogCsv(bad).issues[0].code,'format');
});
test('blank prices mean price on request; both modes retain independent prices',()=>{
 const v=[...values];v[3]='both';v[5]='';v[6]='500';const p=parseCatalogCsv(catalogRowCsv(v));assert.deepEqual(p.issues,[]);assert.equal(p.rows[0].price_on_request,true);assert.equal(p.rows[0].catalog_sale_price,500);
 v[3]='rent';assert.ok(parseCatalogCsv(catalogRowCsv(v)).issues.some(x=>x.field==='mode'));
});
test('malformed counts, nonfinite prices, unknown currencies and categories are rejected',()=>{
 for(const [index,bad] of [[8,'1.5'],[8,'2e2'],[8,'-1'],[8,'0'],[5,'NaN'],[5,'-5'],[5,'0'],[5,'1,000.00'],[4,'XYZ'],[2,'camera ???']]){
  const v=[...values];v[index]=bad;assert.ok(parseCatalogCsv(catalogRowCsv(v)).issues.length,`${index}:${bad}`);
 }
 const v=[...values];v[2]='historic-category';assert.equal(parseCatalogCsv(catalogRowCsv(v),'historic-category').issues.length,0);assert.ok(parseCatalogCsv(catalogRowCsv(v)).issues.length);
});
test('duplicate references and equivalent headers cannot silently overwrite a row',()=>{
 const row=catalogRowCsv(values);assert.ok(parseCatalogCsv(row+row.split('\r\n')[1]).issues.some(x=>x.code==='duplicate'));
 assert.ok(parseCatalogCsv('reference,sku,name,category,mode,currency\na,a,n,kamera-kameras,rent,EUR').issues.some(x=>x.code==='duplicate'));
 assert.deepEqual(parseCatalogCsv('reference;name;category;mode;currency;image_url\na;n;kamera-kameras;rent;EUR;https://example.com/a.jpg').ignored,['image_url']);
});
test('large catalogs are bounded; 2000 and 5000 rows parse, 5001 and oversized files reject',()=>{
 const make=n=>catalogTemplate().split('\r\n')[0]+'\r\n'+Array.from({length:n},(_,i)=>catalogRowCsv([String(i),...values.slice(1)]).split('\r\n')[1]).join('\r\n');
 for(const n of [2000,5000]){const p=parseCatalogCsv(make(n));assert.equal(p.rows.length,n);assert.deepEqual(p.issues,[]);}
 assert.equal(parseCatalogCsv(make(5001)).issues[0].code,'tooLarge');assert.equal(parseCatalogCsv('a'.repeat(COMPANY_CATALOG_FILE_BYTES+1)).issues[0].code,'tooLarge');
});

test('French shop exports map SKU, product title and exact category paths with explicit import defaults',()=>{
 const csv='UGS;Titre du produit;Catégorie\nFR-001;Écran cinéma;"Location matériel Photo &amp; Vidéo, Télévision"';
 const p=parseCatalogCsv(csv,undefined,{mode:'rent',currency:'EUR'});
 assert.deepEqual(p.issues,[]);assert.deepEqual(p.ignored,[]);assert.equal(p.rows[0].catalog_reference,'FR-001');assert.equal(p.rows[0].name,'Écran cinéma');assert.equal(p.rows[0].category,'video-monitore');assert.equal(p.rows[0].catalog_mode,'rent');assert.equal(p.rows[0].price_day,null);assert.equal(p.rows[0].price_on_request,true);
 assert.ok(parseCatalogCsv(csv).issues.some(x=>x.field==='currency'));
});
test('declared sale categories survive rental defaults and explicit columns always win',()=>{
 const csv='UGS;Titre du produit;Catégorie\nS-1;Disque dur RAID;"Accessoire Photo (Vente), Vente"';
 const p=parseCatalogCsv(csv,undefined,{mode:'rent',currency:'CHF'});assert.deepEqual(p.issues,[]);assert.equal(p.rows[0].catalog_mode,'sale');assert.equal(p.rows[0].currency,'CHF');assert.equal(p.rows[0].catalog_sale_price,null);
 const explicit=csv.replace('Catégorie\n','Catégorie;mode;currency\n')+';both;GBP';
 assert.equal(parseCatalogCsv(explicit,undefined,{mode:'rent',currency:'EUR'}).rows[0].catalog_mode,'both');assert.equal(parseCatalogCsv(explicit,undefined,{mode:'rent',currency:'EUR'}).rows[0].currency,'GBP');
});
test('unknown categories and invalid supplied defaults fail instead of inventing values',()=>{
 for(const defaults of [{mode:'invalid',currency:'EUR'},{mode:'rent',currency:'XYZ'},{mode:42,currency:'EUR'}])assert.ok(parseCatalogCsv('UGS;Titre du produit;Catégorie\nx;Camera;kamera-kameras',undefined,defaults).issues.length);
 const unknown=parseCatalogCsv('UGS;Titre du produit;Catégorie\nx;Something;Inconnu',undefined,{mode:'rent',currency:'EUR'});assert.ok(unknown.issues.some(x=>x.field==='category'));assert.equal(unknown.rows.length,0);
 const blank='UGS;Titre du produit;Catégorie;mode;currency\nx;Camera;kamera-kameras;;';assert.ok(parseCatalogCsv(blank,undefined,{mode:'rent',currency:'EUR'}).issues.length);
});
test('specific export accessory labels do not turn batteries, props or VR headsets into cameras',()=>{
 for(const [name,category,expected] of [
  ['Batterie Profoto','Flash Photo, Batterie Profoto','strom-akkus'],
  ['Camera prop','Accessoire de scène - Property, Pack Tournage','requisiten-hand'],
  ['Casque de réalité virtuelle','Caméra 3D','video-other'],
  ['Gimbal stabilisé','Non classé','grip-gimbal'],
  ['Optique zoom','Vidéoprojecteur, Accessoire Vidéoprojecteur','video-other'],
  ['Nikon zoom','Objectif Nikon (F), Téléobjectif - Nikon F','kamera-objektive']]){
   const p=parseCatalogCsv(`UGS;Titre du produit;Catégorie\nx;${name};${category}`,undefined,{mode:'rent',currency:'EUR'});assert.deepEqual(p.issues,[]);assert.equal(p.rows[0].category,expected);
 }
});
test('duplicate shop references and equivalent headers remain blocked',()=>{
 const csv='UGS;Titre du produit;Catégorie\nx;Camera;kamera-kameras\nx;Other;kamera-kameras';assert.ok(parseCatalogCsv(csv,undefined,{mode:'rent',currency:'EUR'}).issues.some(x=>x.code==='duplicate'));
 assert.ok(parseCatalogCsv('UGS;reference;Titre du produit;Catégorie\nx;x;Camera;kamera-kameras',undefined,{mode:'rent',currency:'EUR'}).issues.some(x=>x.code==='duplicate'));
});

const shopCsv='UGS;Titre du produit;Catégories\r\nFR-1;Écran cinéma;kamera-kameras';
const shopPreview=csv=>parseCatalogCsv(csv,undefined,{mode:'rent',currency:'EUR'});
test('UTF-8 and BOM-marked Excel UTF-16 in either byte order preserve Unicode',()=>{
 const source=shopCsv.replace('Écran cinéma','Écran 🎥 — 東京');
 for(const bytes of [Buffer.from(source),Buffer.from('\uFEFF'+source),Buffer.from('\uFEFF'+source,'utf16le'),Buffer.from('\uFEFF'+source,'utf16le').swap16()]){
  const text=decodeCatalogFile(bytes);
  assert.equal(text,source);
  const parsed=shopPreview(text);
  assert.deepEqual(parsed.issues,[]);
  assert.equal(parsed.rows[0].name,'Écran 🎥 — 東京');
 }
});
test('French Windows-1252 requires recognised catalog headers and preserves accents, punctuation and euro',()=>{
 const raw=Buffer.from('\r\nsep=;\r\n'+shopCsv.replace('Écran cinéma','L\x92écran cinéma \x80'),'latin1');
 const parsed=shopPreview(decodeCatalogFile(raw));
 assert.deepEqual(parsed.issues,[]);
 assert.deepEqual(parsed.ignored,[]);
 assert.equal(parsed.rows[0].name,'L’écran cinéma €');
 assert.equal(decodeCatalogFile(Buffer.from('reference,name,category\nA,Écran,kamera-kameras','latin1')),'reference,name,category\nA,Écran,kamera-kameras');
 assert.throws(()=>decodeCatalogFile(Buffer.from('Autre;Nom;Catégorie\nA;Écran;kamera-kameras','latin1')),/format/);
});
test('legacy catalog titles can reach review without silently assigning columns',()=>{
 const source='\r\nsep=;\r\n"Code article";Désignation;Famille;Prix location\r\n001;"Écran; cinéma";Vidéoprojecteur;20,50';
 const decoded=decodeCatalogFile(Buffer.from(source,'latin1'));
 assert.equal(decoded,source);
 assert.equal(shopPreview(decoded).rows.length,0);
 assert.deepEqual(inspectCatalogMapping(decoded).headers,[
  {index:0,label:'Code article'},{index:1,label:'Désignation'},{index:2,label:'Famille'},
 ]);
 const reviewed=applyCatalogMapping(decoded,'header',['reference','name','category'].map((target,index)=>({index,target})));
 const result=shopPreview(reviewed);
 assert.deepEqual(result.issues,[]);
 assert.equal(result.rows[0].name,'Écran; cinéma');
 assert.equal(result.rows[0].catalog_reference,'001');
 assert.equal(result.rows[0].price_day,20.5);
 for(const headers of ['UGS;Libellé;Catégorie','Code produit;Nom;Catégorie','Référence;Nom;Famille']){
  const csv=headers+'\n1;Écran;kamera-kameras';
  assert.equal(decodeCatalogFile(Buffer.from(csv,'latin1')),csv);
  assert.equal(inspectCatalogMapping(csv).headers.length,1);
 }
});
test('legacy review rejects ordinary documents, missing catalog evidence, ambiguous structures and binary data',()=>{
 for(const csv of [
  'Rapport de décembre\nÉcran;note;fin', 'Numéro;Nom;Adresse\n1;Élodie;Paris',
  'Nom;Famille;Identifiant\nÉlodie;Martin;1','Code produit;Désignation;Famille\n1;Écran;Divers',
  'UGS;Désignation;Catégorie','UGS;Désignation;Catégorie\n1;Écran',
  'UGS;Désignation;Catégorie\n1;"Écran;Divers','UGS;Ref;Désignation;Catégorie\n1;1;Écran;Divers',
  'UGS;Désignation;Catégorie\n1;Écran;Divers\0','UGS;Désignation;Catégorie\n1;Écran;Divers\x81',
 ])assert.throws(()=>decodeCatalogFile(Buffer.from(csv,'latin1')),/format/);
});
test('broken declared encoding, mixed text, binary, control characters and replacement characters fail closed',()=>{
 for(const bytes of [
  Buffer.alloc(0),Buffer.from(' \r\n'),Buffer.from('PK\x03\x04'),Buffer.from(shopCsv,'utf16le'),
  Buffer.from([0xff,0xfe,0x41]),Buffer.from([0xfe,0xff,0xd8,0x00]),
  Buffer.concat([Buffer.from('\uFEFF'),Buffer.from(shopCsv,'latin1')]),
  Buffer.concat([Buffer.from(shopCsv),Buffer.from([0xe9])]),
  Buffer.from(shopCsv+'\uFFFD'),Buffer.from(shopCsv+'\0'),Buffer.from(shopCsv+'\x1b'),
  Buffer.from(shopCsv+'\x81','latin1'),Buffer.from(shopCsv+'\x7f')
 ])assert.throws(()=>decodeCatalogFile(bytes),/format/);
});
test('catalog file limit applies both before and after transcoding',()=>{
 assert.throws(()=>decodeCatalogFile(new Uint8Array(COMPANY_CATALOG_FILE_BYTES+1)),/tooLarge/);
 const expanded=Buffer.from(shopCsv+'é'.repeat(COMPANY_CATALOG_FILE_BYTES/2),'latin1');
 assert.ok(expanded.length<COMPANY_CATALOG_FILE_BYTES);
 assert.throws(()=>decodeCatalogFile(expanded),/tooLarge/);
});
test('Excel separator lines and leading whitespace-only lines work for each supported delimiter',()=>{
 for(const delimiter of [';',',','\t']){
  for(const prefix of ['\n \t\r\n','\uFEFF\r\nsep='+delimiter+'\r\n','SEP='+delimiter+'\n\n']){
   const parsed=shopPreview(prefix+shopCsv.replaceAll(';',delimiter));
   assert.deepEqual(parsed.issues,[]);
   assert.deepEqual(parsed.ignored,[]);
   assert.equal(parsed.rows[0].catalog_reference,'FR-1');
  }
 }
 assert.ok(shopPreview('sep=|\n'+shopCsv).issues.length);
 assert.ok(shopPreview('sep=,\n'+shopCsv).issues.length);
 assert.ok(shopPreview(shopCsv+'\nsep=;').issues.length);
});
test('quoted header punctuation does not override the separator and duplicate category aliases still fail',()=>{
 const parsed=shopPreview('UGS,Titre du produit,Catégories,"a;b;c;d;e"\rFR-1,Écran,kamera-kameras,note');
 assert.deepEqual(parsed.issues,[]);
 assert.deepEqual(parsed.ignored,['a;b;c;d;e']);
 const duplicate=shopPreview(shopCsv.replace('Catégories','Catégories;Catégorie')+';kamera-kameras');
 assert.ok(duplicate.issues.some(issue=>issue.field==='category'&&issue.code==='duplicate'));
});
test('only untitled and entirely empty columns skip confirmation, without shifting values',()=>{
 const source='UGS;;Titre du produit;Catégories; \nA;;Écran;kamera-kameras;\nB; ;Optique;kamera-objektive;""';
 assert.deepEqual(shopPreview(source).ignored,[]);
 assert.deepEqual(shopPreview(source).rows.map(r=>r.name),['Écran','Optique']);
 assert.deepEqual(shopPreview(source.replace('B; ;','B;valeur;')).ignored,['#2']);
 assert.deepEqual(shopPreview(source.replace('UGS;;','UGS;Stock;')).ignored,['Stock']);
 assert.ok(shopPreview(source+';extra').issues.some(i=>i.code==='format'));
});
test('header and product issues point at physical lines after Excel directives and skipped blank lines',()=>{
 for(const newline of ['\n','\r\n','\r']){
  const csv=['\uFEFF',' \t','sep=;','','UGS;Titre du produit;Catégories','A;Écran;kamera-kameras','',';;','A;Optique;kamera-objektive','B;too few'].join(newline);
  assert.deepEqual(shopPreview(csv).issues,[
   {row:9,field:'reference',code:'duplicate'},
   {row:10,field:'',code:'format'},
  ]);
  const missing=shopPreview(csv.replace('Catégories','Autre'));
  assert.deepEqual(missing.issues[0],{row:5,field:'category',code:'required'});
  assert.equal(shopPreview(['','sep=;','UGS;Titre du produit;Catégories'].join(newline)).issues[0].row,4);
 }
});
test('multiline product errors use the first physical line of the record and preserve subsequent offsets',()=>{
 for(const newline of ['\n','\r\n','\r']){
  const csv=['sep=;','UGS;Titre du produit;Catégories','A;"Écran','de cinéma";kamera-kameras','','B;"Objectif','zoom";Inconnu','C;;kamera-kameras'].join(newline);
  const result=shopPreview(csv);
  assert.equal(result.rows[0].name,'Écran'+newline+'de cinéma');
  assert.deepEqual(result.issues,[
   {row:6,field:'category',code:'invalid'},
   {row:8,field:'name',code:'required'},
  ]);
  const malformed=shopPreview(csv+newline+'D;"unfinished'+newline+'line');
  assert.deepEqual(malformed.issues,[{row:9,field:'',code:'format'}]);
 }
});
