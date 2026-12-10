import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {runInThisContext} from 'node:vm';
import {randomUUID,createHash,webcrypto} from 'node:crypto';
import {performance} from 'node:perf_hooks';

// Pure data regression suite. No browser, provider, private file/API or native
// runtime. Transpile only these explicit TS inputs; no ambient project lookup.
// runInThisContext keeps the same realm as the ordinary object fixtures below.
const here=dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url);
const ts=require(process.env.CINEGENIUS_TYPESCRIPT_MODULE || 'typescript');
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const inputs=new Map(),cache=new Map(),sha=b=>createHash('sha256').update(b).digest('hex');
function load(filename){
 const file=resolve(filename);if(cache.has(file))return cache.get(file).exports;
 const bytes=readFileSync(file);inputs.set(file,sha(bytes));
 const module={exports:{}};cache.set(file,module);
 const code=ts.transpileModule(bytes.toString('utf8'),{fileName:file,compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const localRequire=name=>{if(!name.startsWith('.'))return require(name);let path=resolve(dirname(file),name);if(!existsSync(path))path+='.ts';assert.ok(existsSync(path),'Missing real local dependency '+name);return load(path);};
 const compiled=runInThisContext('(function(require,module,exports,__filename,__dirname){\n'+code+'\n})',{filename:file});
 compiled(localRequire,module,module.exports,file,dirname(file));return module.exports;
}
const m=load(resolve(here,'browser-workspace-moodboard.ts'));
const create=(title='Moodboard',id=randomUUID())=>m.createWorkspaceMoodboard(title,id,1);
const uid=()=>randomUUID(),clone=value=>structuredClone(value),bytes=text=>new TextEncoder().encode(text);
const decode=value=>m.decodeWorkspaceMoodboard(bytes(typeof value==='string'?value:JSON.stringify(value)));
const note=(text='A note',tone='plain',span=1)=>({kind:'note',text,tone,span});
const image=(assetId=uid(),alt='Reference',caption='Caption',span=1)=>({kind:'image',assetId,alt,caption,span});
const link=(url='https://example.test/reference',title='Link',description='Description',span=1)=>({kind:'link',url,title,description,span});
function add(board,input,id=uid()){return m.addWorkspaceMoodboardCard(board,input,id);}
function freeze(value,seen=new Set()){
 if(value&&typeof value==='object'&&!seen.has(value)){seen.add(value);for(const item of Object.values(value))freeze(item,seen);Object.freeze(value);}return value;
}
const rejected=operation=>assert.throws(operation,error=>error instanceof m.WorkspaceMoodboardError);
function unchanged(board,operation){const before=JSON.stringify(board);freeze(board);const next=operation(board);assert.equal(JSON.stringify(board),before);return next;}
function sample(){let board=create();board=add(board,note('Red\nBlue','accent',2));board=add(board,image());return add(board,link());}
function altered(board,change){const value=clone(board);change(value);return value;}

 test('create and real codec roundtrip retain exactly content, not project or account authority',()=>{
 const board=create('製作 • Café');assert.equal(board.format,'cinegenius.workspace.moodboard');assert.equal(board.version,1);assert.deepEqual(board.cards,[]);
 assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(board)),board);
 assert.deepEqual(Object.keys(board).sort(),['cards','description','format','id','title','version']);
 });
 test('full board lifecycle edits note, image and link then reorders, removes and roundtrips',()=>{
 let board=create();board=unchanged(board,b=>m.updateWorkspaceMoodboard(b,{title:'Location references',description:'Scene 4\nNight'}));
 board=unchanged(board,b=>add(b,note()));board=unchanged(board,b=>add(b,image()));board=unchanged(board,b=>add(b,link()));
 const [n,i,l]=board.cards.map(c=>c.id),newAsset=uid();
 board=unchanged(board,b=>m.updateWorkspaceMoodboardCard(b,n,{text:'Warm practicals',tone:'accent',span:2}));
 board=unchanged(board,b=>m.updateWorkspaceMoodboardCard(b,i,{assetId:newAsset,alt:'Night street',caption:'Keep original image',span:2}));
 board=unchanged(board,b=>m.updateWorkspaceMoodboardCard(b,l,{url:'https://example.test/new?q=light#frame',title:'Frame reference',description:'A caption'}));
 board=unchanged(board,b=>m.moveWorkspaceMoodboardCard(b,l,0));board=unchanged(board,b=>m.removeWorkspaceMoodboardCard(b,n));
 const result=m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(board));assert.deepEqual(result,board);assert.deepEqual(result.cards.map(c=>c.id),[l,i]);assert.equal(result.cards[1].assetId,newAsset);
 });
 test('validation returns a deeply detached ordinary JSON snapshot',()=>{
 const source=sample(),validated=m.validateWorkspaceMoodboard(source);assert.deepEqual(validated,source);assert.notEqual(validated,source);assert.notEqual(validated.cards,source.cards);
 for(let i=0;i<source.cards.length;i++)assert.notEqual(validated.cards[i],source.cards[i]);
 source.cards[0].text='Changed outside';validated.cards[1].caption='Changed result';assert.equal(validated.cards[0].text,'Red\nBlue');assert.equal(source.cards[1].caption,'Caption');
 assert.equal(Object.getPrototypeOf(validated),Object.prototype);
 });
 test('mutation outputs do not retain references to card input or patch objects',()=>{
 const input=image(),first=add(create(),input);input.caption='Outside mutation';assert.equal(first.cards[0].caption,'Caption');
 const patch={caption:'Edited'};const second=m.updateWorkspaceMoodboardCard(first,first.cards[0].id,patch);patch.caption='Changed patch';assert.equal(second.cards[0].caption,'Edited');assert.equal(first.cards[0].caption,'Caption');
 second.cards[0].alt='Changed output';assert.equal(first.cards[0].alt,'Reference');
 });
 test('two boards are isolated even when they reference the same canonical private FileID',()=>{
 const asset=uid(),a=add(create('A'),image(asset)),b=add(create('B'),image(asset));const savedB=clone(b);
 const updated=m.updateWorkspaceMoodboardCard(a,a.cards[0].id,{caption:'Only A'});const empty=m.removeWorkspaceMoodboardCard(updated,a.cards[0].id);
 assert.deepEqual(b,savedB);assert.deepEqual(m.workspaceMoodboardAssetIds(empty),[]);assert.deepEqual(m.workspaceMoodboardAssetIds(b),[asset.toLowerCase()]);
 });
 test('moving cards changes only visual order, retaining all exact per-ID contents',()=>{
 const original=sample(),content=new Map(original.cards.map(c=>[c.id,JSON.stringify(c)]));let board=freeze(original);
 for(const [id,destination] of [[original.cards[2].id,0],[original.cards[0].id,2],[original.cards[1].id,0]]){
  board=unchanged(board,b=>m.moveWorkspaceMoodboardCard(b,id,destination));
  assert.equal(new Set(board.cards.map(c=>c.id)).size,3);for(const card of board.cards)assert.equal(JSON.stringify(card),content.get(card.id));
 }
 assert.deepEqual(m.decodeWorkspaceMoodboard(m.encodeWorkspaceMoodboard(board)),board);
 });
 test('moves reject invalid destinations and missing IDs without changing the source',()=>{
 const board=freeze(sample()),before=JSON.stringify(board),id=board.cards[0].id;
 for(const target of [-1,board.cards.length,1.5,NaN,Infinity,'1',null])rejected(()=>m.moveWorkspaceMoodboardCard(board,id,target));
 rejected(()=>m.moveWorkspaceMoodboardCard(board,uid(),0));assert.equal(JSON.stringify(board),before);
 assert.deepEqual(m.moveWorkspaceMoodboardCard(board,id,0),board);assert.notEqual(m.moveWorkspaceMoodboardCard(board,id,0),board);
 });
 test('asset references are unique sorted FileIDs; removing a card never mutates other image cards',()=>{
 const a=uid().toUpperCase(),b=uid().toUpperCase();let board=add(create(),image(a));board=add(board,image(a.toLowerCase()));board=add(board,image(b));
 assert.deepEqual(m.workspaceMoodboardAssetIds(board),[a.toLowerCase(),b.toLowerCase()].sort());
 const before=clone(board.cards[1]);const result=m.removeWorkspaceMoodboardCard(freeze(board),board.cards[0].id);assert.deepEqual(result.cards[0],before);assert.equal(result.cards.length,2);
 assert.deepEqual(m.workspaceMoodboardAssetIds(result),[a.toLowerCase(),b.toLowerCase()].sort());
 });
 test('case-insensitive card selection preserves stored identity spelling',()=>{
 let board=add(create(),note(),uid().toUpperCase());const id=board.cards[0].id;
 board=m.updateWorkspaceMoodboardCard(board,id.toLowerCase(),{text:'Matched'});assert.equal(board.cards[0].id,id);assert.equal(board.cards[0].text,'Matched');
 assert.deepEqual(m.removeWorkspaceMoodboardCard(board,id.toLowerCase()).cards,[]);
 });
 test('duplicate card UUIDs are refused case-insensitively at decode, validation and add',()=>{
 let board=add(create(),note(),uid().toUpperCase());const duplicate={...board.cards[0],id:board.cards[0].id.toLowerCase()};
 const bad={...board,cards:[...board.cards,duplicate]};rejected(()=>m.validateWorkspaceMoodboard(bad));rejected(()=>decode(bad));rejected(()=>add(board,note('Second'),duplicate.id));
 });
 test('board, card and image identities must be UUID strings, never URL/path or authority references',()=>{
 for(const invalid of ['',null,1,{},'user_owner','../file','https://example.test/image','/api/media/a',uid()+' ',uid().replaceAll('-','')]){
  rejected(()=>create('Board',invalid));rejected(()=>add(create(),note(),invalid));rejected(()=>add(create(),image(invalid)));
 }
 const board=add(create('Board',uid().toUpperCase()),image(uid().toUpperCase()));assert.equal(m.workspaceMoodboardAssetIds(board).length,1);
 });
 test('root format, version and exact keys reject authority-bearing or future fields',()=>{
 const board=create();for(const change of [v=>v.format='cinegenius.floorplan',v=>v.version=2,v=>v.version=true,v=>v.version='1',v=>v.version=null,v=>delete v.title,v=>delete v.cards])rejected(()=>decode(altered(board,change)));
 for(const key of ['ownerID','accountId','projectID','teamId','fileId','permissions','versionId','source','createdBy','__proto__']){
  const raw=JSON.parse(JSON.stringify(board));Object.defineProperty(raw,key,{enumerable:true,value:'must-not-grant-access'});rejected(()=>m.validateWorkspaceMoodboard(raw));rejected(()=>decode(raw));
 }
 });
 test('card unions are closed and cannot smuggle inline image/media or another card type fields',()=>{
 for(const [input,extra] of [[note(),{url:'https://example.test'}],[image(),{data:'data:image/png;base64,AAAA'}],[image(),{path:'/private/original'}],[image(),{mime:'image/png'}],[link(),{text:'Unexpected'}],[note(),{tone:'future'}],[{kind:'future'},{}]])rejected(()=>add(create(),{...input,...extra}));
 });
 test('card kind and ID cannot be rewritten through mutation patches',()=>{
 const board=freeze(sample()),id=board.cards[0].id;
 for(const patch of [{id:uid()},{kind:'link'},{assetId:uid()},{ownerID:'user_X'},{span:3}])rejected(()=>m.updateWorkspaceMoodboardCard(board,id,patch));
 rejected(()=>add(board,{...note(),id:uid()}));assert.equal(board.cards[0].kind,'note');
 });
 test('sparse, subclassed, accessor and decorated card arrays are rejected without reading elements',()=>{
 const badArrays=[];const sparse=Array(1);badArrays.push(sparse);const decorated=[];decorated.extra='lost';badArrays.push(decorated);
 const hidden=[];Object.defineProperty(hidden,'extra',{value:1});badArrays.push(hidden);
 const symbolic=[];symbolic[Symbol('extra')]=1;badArrays.push(symbolic);
 class OtherArray extends Array{};badArrays.push(new OtherArray());
 let reads=0;const accessor=[];Object.defineProperty(accessor,'0',{enumerable:true,get(){reads++;return {...note(),id:uid()};}});accessor.length=1;badArrays.push(accessor);
 for(const cards of badArrays)rejected(()=>m.validateWorkspaceMoodboard({...create(),cards}));assert.equal(reads,0);
 });
 test('validation rejects object and card getters before executing their values',()=>{
 let reads=0;const board=create();Object.defineProperty(board,'title',{enumerable:true,get(){reads++;return 'Getter';}});rejected(()=>m.validateWorkspaceMoodboard(board));assert.equal(reads,0);
 for(const key of ['kind','text']){
  const card={...note(),id:uid()};Object.defineProperty(card,key,{enumerable:true,get(){reads++;return key==='kind'?'note':'Getter';}});
  rejected(()=>m.validateWorkspaceMoodboard({...create(),cards:[card]}));assert.equal(reads,0);
 }
 });
 test('mutation input and patch getters are rejected without side effects',()=>{
 let reads=0;const board=sample(),patch={};Object.defineProperty(patch,'title',{enumerable:true,get(){reads++;return 'Getter';}});
 rejected(()=>m.updateWorkspaceMoodboard(board,patch));
 const notePatch={};Object.defineProperty(notePatch,'text',{enumerable:true,get(){reads++;return 'Getter';}});rejected(()=>m.updateWorkspaceMoodboardCard(board,board.cards[0].id,notePatch));
 const input={kind:'note',tone:'plain'};Object.defineProperty(input,'text',{enumerable:true,get(){reads++;return 'Getter';}});rejected(()=>add(board,input));assert.equal(reads,0);
 });
 test('symbols, non-enumerable fields and custom object prototypes cannot be silently lost',()=>{
 const board=create();const symbol=clone(board);symbol[Symbol('x')]=1;rejected(()=>m.validateWorkspaceMoodboard(symbol));
 const hidden=clone(board);Object.defineProperty(hidden,'extra',{value:1});rejected(()=>m.validateWorkspaceMoodboard(hidden));
 const inherited=Object.assign(Object.create({rights:'admin'}),board);rejected(()=>m.validateWorkspaceMoodboard(inherited));
 const nullPrototype=Object.assign(Object.create(null),board);assert.deepEqual(m.validateWorkspaceMoodboard(nullPrototype),board);
 });
 test('explicit null fields remain invalid and span:null is not silently replaced by its default',()=>{
 const board=sample();for(const key of ['id','title','description','cards','format','version'])rejected(()=>m.validateWorkspaceMoodboard({...board,[key]:null}));
 for(const input of [{...note(),span:null},{...note(),tone:null},{...note(),text:null},{...image(),assetId:null},{...image(),caption:null},{...link(),url:null}])rejected(()=>add(create(),input));
 const defaultSpan=add(create(),{kind:'note',text:'No explicit span',tone:'plain'});assert.equal(defaultSpan.cards[0].span,1);
 });
 test('title limits count combined graphemes, emoji and UTF-8 text rather than code units',()=>{
 for(const title of ['e\u0301'.repeat(100),'👩‍👩‍👧‍👦'.repeat(100),'漢'.repeat(100),'e'+'\u0301'.repeat(2000)])assert.equal(create(title).title,title);
 for(const title of ['e\u0301'.repeat(101),'👩‍👩‍👧‍👦'.repeat(101),'漢'.repeat(101),'',' \t '])rejected(()=>create(title));
 });
 test('card text and descriptions enforce independent user-facing length limits',()=>{
 const noteMax=add(create(),note('n'.repeat(10000)));assert.equal(noteMax.cards[0].text.length,10000);rejected(()=>add(create(),note('n'.repeat(10001))));
 assert.equal(m.updateWorkspaceMoodboard(create(),{description:'d'.repeat(2000)}).description.length,2000);rejected(()=>m.updateWorkspaceMoodboard(create(),{description:'d'.repeat(2001)}));
 add(create(),image(uid(),'a'.repeat(300),'c'.repeat(2000)));rejected(()=>add(create(),image(uid(),'a'.repeat(301))));rejected(()=>add(create(),image(uid(),'ok','c'.repeat(2001))));
 add(create(),link('https://example.test','t'.repeat(200),'d'.repeat(2000)));rejected(()=>add(create(),link('https://example.test','t'.repeat(201))));
 });
 test('multiline note/caption/description text is retained while titles, alt and URLs remain single line',()=>{
 const value='line1\r\nline2\tend\u2028next\u2029last';let board=m.updateWorkspaceMoodboard(create(),{description:value});board=add(board,note(value));board=add(board,image(uid(),'Normal alt',value));board=add(board,link('https://example.test','Normal title',value));
 assert.equal(decode(board).cards[0].text,value);assert.equal(decode(board).description,value);
 for(const value of ['a\nb','a\rb','a\tb','a\u2028b','a\u2029b']){rejected(()=>create(value));rejected(()=>add(create(),image(uid(),value)));rejected(()=>add(create(),link('https://example.test',value)));}
 });
 test('control characters and isolated surrogates are rejected without replacing valid Unicode',()=>{
 for(const control of ['\u0000','\u0001','\u0008','\u000B','\u000C','\u000E','\u001F','\u007F','\u0085','\u009F','\uD800','\uDC00']){
  rejected(()=>create('A'+control+'B'));rejected(()=>add(create(),note('A'+control+'B')));rejected(()=>add(create(),image(uid(),'A'+control+'B')));
 }
 const valid=add(create('🎬'),note('👨‍👩‍👧‍👦 café 東京'));assert.equal(decode(valid).cards[0].text,'👨‍👩‍👧‍👦 café 東京');
 });
 test('ordinary HTTP/HTTPS links remain exact strings, with Unicode and encoded URL components intact',()=>{
 for(const url of ['http://example.test/a','HTTPS://example.test/path?q=hello%20world#frame','https://例え.テスト/画像','https://example.test:8443/a%2Fb?x=%40']){
  const board=add(create(),link(url));assert.equal(board.cards[0].url,url);assert.equal(decode(board).cards[0].url,url);
 }
 });
 test('executable schemes, hidden whitespace, backslashes, relative links and credentials are rejected',()=>{
 const urls=['javascript:alert(1)','JaVaScRiPt:alert(1)','data:text/html,<script>alert(1)</script>','file:///etc/passwd','blob:https://example.test/id','mailto:user@example.test','tel:123','//example.test/path','/relative/path','example.test',' https://example.test','https://example.test ','https://exa\nmple.test','https://example.test\t/a','https://example.test/\u00a0x','https:\\example.test','https://user:password@example.test','https://user@example.test','https://:secret@example.test','https://u%40x:pass@example.test','https://good.test@evil.test','https://'];
 for(const url of urls)rejected(()=>add(create(),link(url)));
 });
 test('decoder rejects malformed UTF-8 instead of accepting a replacement character',()=>{
 for(const value of [new Uint8Array([0xC0,0xAF]),new Uint8Array([0xED,0xA0,0x80]),new Uint8Array([0xF0,0x28,0x8C,0xBC])])rejected(()=>m.decodeWorkspaceMoodboard(value));
 const valid=bytes(JSON.stringify(create())),bad=new Uint8Array(valid.length+1);bad.set(valid);bad[valid.length]=0xFF;rejected(()=>m.decodeWorkspaceMoodboard(bad));
 });
 test('the real parser rejects ordinary and escaped-equivalent duplicate keys at root and card levels',()=>{
 const board=sample(),source=JSON.stringify(board);
 const cases=[source.replace('"title":"Moodboard"','"title":"Moodboard","title":"Other"'),source.replace('"title":"Moodboard"',String.raw`"title":"Moodboard","ti\u0074le":"Other"`),source.replace('"kind":"note"','"kind":"note","kind":"image"'),source.replace('"text":"Red\\nBlue"',String.raw`"text":"Red\nBlue","te\u0078t":"Other"`)];
 for(const bad of cases){assert.notEqual(bad,source);rejected(()=>m.decodeWorkspaceMoodboard(bytes(bad)));}
 });
 test('malformed framing, booleans as versions and trailing JSON are refused',()=>{
 for(const value of ['', '[]','null','true','{}',JSON.stringify(create())+'{}',JSON.stringify(create()).replace('"version":1','"version":1e999'),JSON.stringify(create()).replace('"version":1','"version":true')])rejected(()=>m.decodeWorkspaceMoodboard(bytes(value)));
 });
 test('server/account/asset access assertions cannot be imported as content or inferred from a valid FileID',()=>{
 const board=add(create(),image()),card=board.cards[0];
 for(const key of ['ownerId','accountId','teamId','projectId','fileId','storagePath','signedUrl','permissions','canRead','isAdmin'])rejected(()=>m.validateWorkspaceMoodboard({...board,cards:[{...card,[key]:'not-authority'}]}));
 assert.deepEqual(m.workspaceMoodboardAssetIds(board),[card.assetId.toLowerCase()]);assert.ok(!Object.hasOwn(board,'canRead'));
 });
 test('card count is bounded before any oversized array element is inspected',()=>{
 const full={...create(),cards:Array.from({length:200},()=>({...note('x'),id:uid()}))};assert.equal(m.validateWorkspaceMoodboard(full).cards.length,200);
 const oversized=Array(201);let reads=0;Object.defineProperty(oversized,'0',{enumerable:true,get(){reads++;throw Error('must not inspect');}});
 rejected(()=>m.validateWorkspaceMoodboard({...create(),cards:oversized}));assert.equal(reads,0);
 rejected(()=>add(full,note('Card 201')));
 });
 test('byte limit applies to UTF-8 bytes and includes framing, not just string length',()=>{
 const small=create(),encoded=m.encodeWorkspaceMoodboard(small),exact=new Uint8Array(m.WORKSPACE_MOODBOARD_LIMIT);exact.fill(0x20);exact.set(encoded);assert.deepEqual(m.decodeWorkspaceMoodboard(exact),small);
 const over=new Uint8Array(m.WORKSPACE_MOODBOARD_LIMIT+1);over.fill(0x20);over.set(encoded);rejected(()=>m.decodeWorkspaceMoodboard(over));
 const cards=Array.from({length:200},()=>({...note('漢'.repeat(2000)),id:uid()})),value={...create(),cards};assert.ok(JSON.stringify(value).length<m.WORKSPACE_MOODBOARD_LIMIT);assert.ok(bytes(JSON.stringify(value)).length>m.WORKSPACE_MOODBOARD_LIMIT);rejected(()=>m.validateWorkspaceMoodboard(value));
 });
 test('encode/decode have no live byte-buffer aliases to caller or board data',()=>{
 const board=sample(),expected=clone(board),encoded=m.encodeWorkspaceMoodboard(board),decoded=m.decodeWorkspaceMoodboard(encoded);
 encoded.fill(0);assert.deepEqual(decoded,expected);decoded.cards[0].text='Changed decoded';assert.deepEqual(board,expected);
 const next=m.encodeWorkspaceMoodboard(board);next.fill(0);assert.deepEqual(board,expected);
 });
 test('bounded maximum-card and oversized-frame workloads finish within a generous data-only budget',{timeout:15000},t=>{
 const board={...create(),cards:Array.from({length:200},(_,i)=>({...note('item '+i),id:uid()}))};const input=m.encodeWorkspaceMoodboard(board),over=new Uint8Array(m.WORKSPACE_MOODBOARD_LIMIT+1);
 const start=performance.now();for(let i=0;i<20;i++){const decoded=m.decodeWorkspaceMoodboard(input);assert.equal(decoded.cards.length,200);rejected(()=>m.decodeWorkspaceMoodboard(over));}
 const elapsed=performance.now()-start;t.diagnostic(JSON.stringify({maxCardCount:200,iterations:20,oversizedBytes:over.length,elapsedMilliseconds:elapsed,scope:'pure module+parser, no UI/FPS/device claim'}));assert.ok(elapsed<12000,'Bounded pure-data batch exceeded the generous 12-second budget');
 });
 test('source bindings are explicit and the reviewed modules are unchanged during this run',t=>{
 for(const [file,digest] of inputs){assert.equal(sha(readFileSync(file)),digest);t.diagnostic(file+' SHA256 '+digest);}
 });
