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
