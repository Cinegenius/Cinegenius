import test from 'node:test';import assert from 'node:assert/strict';
import {parseCatalogCsv,catalogTemplate,catalogRowCsv,COMPANY_CATALOG_FILE_BYTES} from './company-catalog.ts';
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
