import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {companyLogoBackground, isCompanyLogoBackground, companyLogoSurface, loadedCompanyLogoSurface} from './company-logo-background.ts';

const pixels=(rgb,alpha=255)=>new Uint8ClampedArray([...rgb,alpha,255,255,255,0,0,0,0,0]);
test('transparent black, white and coloured logos get a contrasting backing without altering pixels',()=>{
 for(const [colour,want] of [[[0,0,0],'light'],[[255,255,255],'dark'],[[0,0,90],'light'],[[240,210,0],'dark']]){
  const input=pixels(colour),before=input.slice();assert.equal(companyLogoSurface(input),want);assert.deepEqual(input,before);
 }
});
test('opaque logos keep their own background, while empty or unusable samples get a neutral backing',()=>{
 for(const c of [[0,0,0],[255,255,255],[0,50,150]])assert.equal(companyLogoSurface([...c,255]),'none');
 for(const p of [[],[1,2],[0,0,0,0],[255,255,255,10]])assert.equal(companyLogoSurface(p),'neutral');
});
test('only four explicit preferences are valid; old/missing read values mean auto',()=>{
 for(const v of ['auto','light','dark','none']){assert.ok(isCompanyLogoBackground(v));assert.equal(companyLogoBackground(v),v);}
 for(const v of [undefined,null,'',false,42,{},'url(evil)','LIGHT']){assert.equal(isCompanyLogoBackground(v),false);assert.equal(companyLogoBackground(v),'auto');}
});
test('sampling is bounded to 64 pixels per dimension, uses the loaded image and safely handles canvas denial',()=>{
 const previous=globalThis.document;const sizes=[],image={complete:true,naturalWidth:8000,naturalHeight:2000};
 try{globalThis.document={createElement:tag=>{assert.equal(tag,'canvas');const canvas={getContext:()=>({drawImage:(actual,x,y,w,h)=>{assert.equal(actual,image);sizes.push([w,h]);},getImageData:()=>({data:pixels([0,0,0])})})};return canvas;}};
  assert.equal(loadedCompanyLogoSurface(image),'light');assert.deepEqual(sizes,[[64,16]]);
  globalThis.document={createElement:()=>{throw new DOMException('Fixture','SecurityError')}};assert.equal(loadedCompanyLogoSurface(image),'neutral');
  assert.equal(loadedCompanyLogoSurface({...image,naturalWidth:0}),'neutral');
 }finally{globalThis.document=previous;}
});
test('additive SQL preserves old company data and rights, defaults old/new rows, constrains writes and preserves omitted settings',async()=>{
 const pg=new PGlite();try{
  await pg.exec(`create role anon; create role authenticated; create table public.companies(id text primary key, name text, logo_url text, published boolean, updated_at timestamptz); alter table public.companies enable row level security; grant select on companies to anon; create policy visible on companies for select to anon using(published); insert into companies values('old','Original','/original',true,'2026-01-01');`);
  const before=(await pg.query('select * from companies')).rows,rights=(await pg.query("select relacl::text,relrowsecurity from pg_class where oid='companies'::regclass")).rows;
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261201212802_company_logo_background.sql',import.meta.url),'utf8'));
  assert.deepEqual((await pg.query('select id,name,logo_url,published,updated_at from companies')).rows,before);
  assert.deepEqual((await pg.query("select relacl::text,relrowsecurity from pg_class where oid='companies'::regclass")).rows,rights);
  assert.equal((await pg.query('select logo_background from companies')).rows[0].logo_background,'auto');
  for(const v of ['light','dark','none','auto']){await pg.query('update companies set logo_background=$1',[v]);assert.equal((await pg.query('select logo_background from companies')).rows[0].logo_background,v);}
  await pg.exec("update companies set logo_background='dark'; update companies set name='Updated'; insert into companies(id) values('new');");
  assert.deepEqual((await pg.query('select logo_background from companies order by id')).rows.map(r=>r.logo_background),['auto','dark']);
  for(const v of [null,'','wrong'])await assert.rejects(pg.query('update companies set logo_background=$1',[v]));
  await pg.exec('set role anon');assert.equal((await pg.query('select logo_background from companies')).rows.length,1);await assert.rejects(pg.exec("update companies set logo_background='none'"));
 }finally{await pg.close();}
});

test('reserved three-choice schema upgrades without resetting a manual choice or old timestamps',async()=>{
 const pg=new PGlite();try{
  await pg.exec("create table companies(id text primary key, logo_background text not null default 'auto' constraint companies_logo_background_check check(logo_background in ('auto','light','dark')),updated_at timestamptz);insert into companies values('old','dark','2026-01-01');");
  const before=(await pg.query('select * from companies')).rows;
  await pg.exec(readFileSync(new URL('../supabase/migrations/20261201212802_company_logo_background.sql',import.meta.url),'utf8'));
  assert.deepEqual((await pg.query('select * from companies')).rows,before);
  await pg.exec("update companies set logo_background='none'");assert.equal((await pg.query('select logo_background from companies')).rows[0].logo_background,'none');
 }finally{await pg.close();}
});
