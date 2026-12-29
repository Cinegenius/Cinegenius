import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
const code=ts.transpileModule(readFileSync(new URL('../app/photo/page.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
const photo={profileId:'owner',imageUrl:'/api/media/owner/photo.webp',likeCount:2,likedByMe:true};
function find(value){if(Array.isArray(value)){for(const child of value){const hit=find(child);if(hit)return hit;}}else if(value?.props){if(value.type==='gallery')return value.props;return find(value.props.children);}}
async function run(params,grid=[photo],detail=[],viewer='viewer'){
 const calls=[];const translate=key=>key;translate.rich=key=>key;
 const deps={'./page.module.css':{default:{views:'views',pages:'pages'}},react:require('react'),'@/components/GalleryReels':{default:'reels'},'@/lib/home-showreels':{homeShowreels:async()=>[]},'react/jsx-runtime':require('react/jsx-runtime'),'next/link':{default:'a'},'lucide-react':{Camera:'camera',ArrowRight:'arrow'},'@clerk/nextjs/server':{auth:async()=>({userId:viewer})},'@/components/PhotoGallery':{PhotoGallery:'gallery'},'next-intl/server':{getTranslations:async()=>translate},'@/lib/community-media-server':{getCommunityMedia:async options=>{calls.push(options);return{photos:calls.length===1?grid:detail,total:100};}}};
 const mod={exports:{}};new Function('require','module','exports',code)(name=>{assert.ok(name in deps,name);return deps[name];},mod,mod.exports);
 const tree=await mod.exports.default({searchParams:Promise.resolve(params)});
 return {gallery:find(tree),calls,tree};
}
test('opening a photo in the current grid reuses the fresh viewer-bound result and likes',async()=>{
 const r=await run({profile_id:'owner',image_url:photo.imageUrl,action:'like'});
 assert.equal(r.calls.length,1);assert.equal(r.calls[0].viewerId,'viewer');assert.deepEqual(r.gallery.selectedPhoto,photo);assert.equal(r.gallery.resumeLike,true);
});
test('media source links retain existing image-only selection semantics',async()=>{
 const r=await run({profile_id:'media:company',image_url:photo.imageUrl});assert.equal(r.calls.length,1);assert.deepEqual(r.gallery.selectedPhoto,photo);
});
test('a deep link outside the grid uses a current permission-checked lookup without a second exact count',async()=>{
 const r=await run({profile_id:'owner',image_url:photo.imageUrl,page:'3'},[],[photo]);
 assert.equal(r.calls.length,2);assert.equal(r.calls[0].page,1);
 assert.deepEqual(r.calls[1],{ownerId:'owner',imageUrl:photo.imageUrl,limit:1,viewerId:'viewer',includeTotal:false});assert.deepEqual(r.gallery.selectedPhoto,photo);
});
test('an image owned by someone else is not substituted for the requested owner',async()=>{
 const r=await run({profile_id:'other',image_url:photo.imageUrl});assert.equal(r.calls.length,2);assert.equal(r.calls[1].ownerId,'other');assert.equal(r.gallery.selectedPhoto,null);
});
test('a subsequent viewer cannot reuse another viewer grid or bypass a denied lookup',async()=>{
 await run({profile_id:'owner',image_url:photo.imageUrl});
 const r=await run({profile_id:'owner',image_url:photo.imageUrl},[],[],'blocked-viewer');assert.equal(r.gallery.selectedPhoto,null);assert.ok(r.calls.every(c=>c.viewerId==='blocked-viewer'));
});
test('without a complete photo selection only the grid is queried',async()=>{
 for(const params of [{},{image_url:photo.imageUrl},{profile_id:'owner'}]){const r=await run(params);assert.equal(r.calls.length,1);assert.equal(r.gallery.selectedPhoto,null);}
});
test('discovery always queries only the first 48 photos, without a total or pagination controls',async()=>{
 for(const page of [undefined,'1','2','999999','-1','invalid',['2','3']]){
  const r=await run({page});
  assert.deepEqual(r.calls,[{page:1,limit:48,viewerId:'viewer',includeTotal:false}]);
  const nodes=[];function visit(v){if(Array.isArray(v))v.forEach(visit);else if(v?.props){nodes.push(v);visit(v.props.children);}}visit(r.tree);
  assert.ok(nodes.every(n=>n.type!=='nav' && !String(n.props.href??'').includes('page=')));
  assert.deepEqual(r.gallery.items,[photo]);
 }
});

function elements(node) {
 if (Array.isArray(node)) return node.flatMap(elements);
 return node?.props ? [node, ...elements(node.props.children)] : [];
}

test('Fresh Frames switches views without loading the hidden media collection',async()=>{
 for(const view of ['all','photos','videos','unknown',['photos','videos']]){
  const r=await run({view});
  const nodes=elements(r.tree);
  const links=nodes.filter(n=>n.type==='a'&&n.props.scroll===false);
  assert.deepEqual(links.map(n=>n.props.href),['/photo','/photo?view=videos','/photo?view=photos']);
  assert.ok(links.every(n=>n.props.prefetch===false));
  const active=links.filter(n=>n.props['aria-current']==='page');
  assert.equal(active.length,1);
  assert.equal(active[0].props.href,view==='videos'||view==='photos'?'/photo?view='+view:'/photo');
  assert.equal(r.calls.length,view==='videos'?0:1);
  assert.equal(!!r.gallery,view!=='videos');
  assert.equal(nodes.some(n=>n.type?.name==='GalleryVideos'),view!=='photos');
 }
});

test('photo-only pages preserve viewer permissions, offer next and previous and recover an outdated page',async()=>{
 for(const page of [1,2,3]){
  const r=await run({view:'photos',page:String(page)});
  assert.deepEqual(r.calls,[{page,limit:48,viewerId:'viewer',includeTotal:true}]);
  const links=elements(r.tree).filter(n=>n.props.rel);
  assert.deepEqual(links.map(n=>n.props.rel),[...(page>1?['prev']:[]),...(page<3?['next']:[])]);
  assert.ok(links.every(n=>n.props.href.startsWith('/photo?view=photos')&&n.props.href.endsWith('#frame-top')));
 }
 const expired=await run({view:'photos',page:'24'},[],[photo]);
 assert.deepEqual(expired.calls.map(q=>q.page),[24,1]);
 assert.deepEqual(expired.gallery.items,[photo]);
 for(const page of ['1e2','-2','2.3','99999999',['2','3']]){
  assert.equal((await run({view:'photos',page})).calls[0].page,1);
 }
 const selected=await run({view:'videos',profile_id:photo.profileId,image_url:photo.imageUrl});
 assert.deepEqual(selected.gallery.selectedPhoto,photo);
});
