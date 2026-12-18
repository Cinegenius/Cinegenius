import test from 'node:test';
import assert from 'node:assert/strict';
import {homeNewsLayout,homeNewsSection} from './home-news-layout.ts';
const post=(id,topic='industry',photo=false)=>({id,topic,entry_type:'news',image_url:photo?`/photo-${id}.webp`:null});
test('illustrated approved candidates supply the visual lead without replacing a story image or duplicating IDs',()=>{
 const rows=[post('tech','technology'),post('fund','funding'),post('photo','industry',true)];
 const images=[rows[2],post('school','education',true),post('community','networking',true)];
 const result=homeNewsLayout(rows,images);
 assert.deepEqual(result.front.map(x=>x.id),['school','photo','community']);
 assert.deepEqual(result.briefs.map(x=>x.id),['tech']);
 assert.equal(result.briefsSection,'technology');
 assert.equal(new Set([...result.front,...result.briefs].map(x=>x.id)).size,4);
 assert.equal(result.front[1],rows[2]);
});
test('one real topic can have multiple illustrated stories without fabricated categories or an unrelated text filler',()=>{
 const images=[post('a','industry',true),post('b','industry',true),post('c','industry',true)];
 assert.deepEqual(homeNewsLayout([post('fund','funding')],images).front.map(x=>x.id),['a','b','c']);
 assert.ok(images.every(x=>homeNewsSection(x)==='industry'));
});
test('missing images, few entries and empty results stay useful and bounded without placeholders',()=>{
 assert.deepEqual(homeNewsLayout([],[]).front,[]);
 const single=post('single');assert.deepEqual(homeNewsLayout([single],[]).front,[single]);
 const rows=Array.from({length:12},(_,i)=>post(String(i),'technology'));
 const result=homeNewsLayout(rows,[]);assert.equal(result.front.length,3);assert.equal(result.briefs.length,3);
 assert.equal(new Set([...result.front,...result.briefs].map(x=>x.id)).size,6);
});
test('workshop/training types have the education rubric; unknown topics stay generic',()=>{
 assert.equal(homeNewsSection({...post('w'),entry_type:'workshop'}),'education');
 assert.equal(homeNewsSection({...post('w'),entry_type:'training'}),'education');
 assert.equal(homeNewsSection(post('unknown','unverified-topic')),'latest');
});
