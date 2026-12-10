import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspaceMoodboard,addWorkspaceMoodboardGroup,addWorkspaceMoodboardCard,encodeWorkspaceMoodboard} from './browser-workspace-moodboard.ts';
import {groupWorkspaceMoodboard,workspaceBoardGroupSelection} from './workspace-moodboard-view.ts';
import {loadWorkspaceBoardExport,renderWorkspaceBoardExport} from './workspace-moodboard-export.ts';
const id='abcdeabc-abcd-4abc-8abc-abcdefabcdef',asset='bcdefbcd-bcde-4bcd-8bcd-bcdefabcdefa';
const labels={language:'en',revision:'Version 4',privateCopy:'Private copy',ungrouped:'Other',categories:{look:'Look',light:'Light',camera:'Camera',art:'Art',mood:'Mood'}};
function fixture(){
 let document=addWorkspaceMoodboardGroup(createWorkspaceMoodboard('SYNTHETIC board',id),'Lighting');
 document=addWorkspaceMoodboardCard(document,{kind:'image',assetId:asset.toUpperCase(),alt:'Reference',caption:'All original spelling',groupId:document.groups[0].id.toUpperCase(),category:'light',source:{label:'Creator',url:'https://example.test/reference'}});
 document=addWorkspaceMoodboardCard(document,{kind:'color',value:'#aB1234',label:'Warm',description:'Color'});
 const opened={document,file:{id,revision:4,versionId:'v4'},receipt:{kind:'workspace-moodboard-receipt'}};
 const file={id:asset,kind:'image',size:3,revision:1,versionId:'i1'},calls=[];
 const library={assertReceiptCurrent:async()=>{calls.push('check');},openMoodboard:async()=>opened,list:async()=>({files:[file],nextCursor:null}),downloadFile:async(_p,f)=>{calls.push(f.id);return {bytes:new Uint8Array([1,2,3]),name:'private.png',mime:'image/png'};}};
 return {document,opened,file,library,calls,project:{id,scope:'project'},current:()=>{}};
}
test('mixed-case group and asset UUIDs render every card once in editor grouping and export',async()=>{
 const f=fixture(),original=encodeWorkspaceMoodboard(f.document),groups=groupWorkspaceMoodboard(f.document,'Other');
 assert.equal(groups[0].cards.length,1);assert.equal(groups[1].cards.length,1);assert.equal(workspaceBoardGroupSelection(f.document,f.document.cards[0]),f.document.groups[0].id);
 const value=await loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),html=renderWorkspaceBoardExport(value,labels);
 assert.match(html,/data:image\/png;base64,AQID/);assert.equal((html.match(/<article /g)||[]).length,2);assert.match(html,/Lighting/);assert.match(html,/Warm/);assert.deepEqual(encodeWorkspaceMoodboard(f.document),original);
});
test('later pages and uppercase file identities still export the referenced original only',async()=>{
 const f=fixture(),other={...f.file,id:'11111111-1111-4111-8111-111111111111'};
 f.library.list=async(_p,options)=>options.cursor?{files:[{...f.file,id:asset.toUpperCase()}],nextCursor:null}:{files:[other],nextCursor:'next'};
 const value=await loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current);assert.deepEqual([...value.images.keys()],[asset]);assert.deepEqual(f.calls,['check',asset.toUpperCase(),'check']);
});
test('missing source and looping pagination fail explicitly without a partial export',async()=>{
 for(const nextCursor of [null,'loop']){const f=fixture();f.library.list=async()=>({files:[],nextCursor});await assert.rejects(loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current));assert.equal(f.calls.length,1);}
});
test('changed revision, version or exact content refuse an old displayed board export',async()=>{
 for(const change of ['revision','version','content']){const f=fixture();f.library.openMoodboard=async()=>({...f.opened,file:{...f.opened.file,...(change==='revision'?{revision:5}:change==='version'?{versionId:'v5'}:{})},document:change==='content'?{...f.document,title:'Changed'}:f.document});await assert.rejects(loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),e=>e.status===409);}
});
test('access withdrawal before completion does not return downloaded private bytes',async()=>{
 const f=fixture();let reads=0;f.library.assertReceiptCurrent=async()=>{if(++reads===2)throw Object.assign(new Error('revoked'),{status:403});};await assert.rejects(loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),e=>e.status===403);
});
test('account change discards an in-flight read',async()=>{
 const f=fixture();let current=true;f.current=()=>{if(!current)throw new Error('changed account');};f.library.downloadFile=async()=>{current=false;return{bytes:new Uint8Array([1]),mime:'image/png'};};await assert.rejects(loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),/changed account/);
});
test('image MIME and size restrictions apply to actual bytes as well as metadata',async()=>{
 for(const mode of ['metadata','bytes','mime']){const f=fixture();if(mode==='metadata')f.file.size=40*1024*1024+1;else f.library.downloadFile=async()=>({bytes:new Uint8Array(mode==='bytes'?40*1024*1024+1:1),mime:mode==='mime'?'text/html':'image/png'});await assert.rejects(loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),e=>e.status===(mode==='mime'?400:413));}
});
test('HTML escapes member text and does not include account, receipt, or private URL data',async()=>{
 const f=fixture();f.document.title='</title><script>alert(1)</script>';f.document.cards[0].alt='" onerror="alert(1)';const value=await loadWorkspaceBoardExport(f.library,f.project,f.opened,f.current),html=renderWorkspaceBoardExport(value,labels);assert.ok(!html.includes('<script>'));assert.ok(!html.includes('alt="" onerror='));assert.match(html,/&lt;script&gt;/);assert.ok(!html.includes('workspace-moodboard-receipt'));assert.ok(!html.includes('/api/work/'));assert.match(html,/default-src 'none'/);
});
test('renderer cannot substitute remote or executable image data',()=>{
 const f=fixture();for(const image of ['https://example.test/private.png','data:text/html;base64,PHNjcmlwdD4=','data:image/svg+xml;base64,AAAA'])assert.throws(()=>renderWorkspaceBoardExport({document:f.document,revision:4,images:new Map([[asset,image]])},labels));
});
test('legacy v1 export preserves its version and exact canonical bytes',()=>{
 let document=createWorkspaceMoodboard('Legacy',id,1);document=addWorkspaceMoodboardCard(document,{kind:'note',text:'Unchanged',tone:'plain'});const before=encodeWorkspaceMoodboard(document);const html=renderWorkspaceBoardExport({document,revision:1,images:new Map()},labels);assert.match(html,/Unchanged/);assert.equal(document.version,1);assert.deepEqual(encodeWorkspaceMoodboard(document),before);
});
