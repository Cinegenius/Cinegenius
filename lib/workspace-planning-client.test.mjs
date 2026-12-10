/** Synthetic wire tests; no real accounts, browser storage or network. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspacePlanningClient} from './workspace-planning-client.ts';
import {planningInput,planningDate,planningInstant,planningTimeZone} from './workspace-planning-validation.ts';
const id='10000000-0000-4000-8000-000000000001';
const p={id,scope:'mine',title:'SYNTHETIC',revision:1,teamId:null,canEdit:true};
const task={id,revision:1,title:'SYNTHETIC task',note:'',status:'open',priority:'normal',assigneeUserId:null,due:null,referenceIds:[],fileIds:[]};
const envelope={format:'cinegenius.workspace-planning',version:1,accountId:'user_Alpha',project:p,canEdit:true};
const page=(overrides={})=>({...envelope,kind:'task',items:[task],nextCursor:null,...overrides});
function setup(fetcher){const controller=new AbortController();let current=true;const c=createWorkspacePlanningClient({origin:'https://synthetic.example.test',accountId:'user_Alpha',signal:controller.signal,assertCurrent(){if(!current)throw Error('SYNTHETIC switched account');},fetch:fetcher});return{c,controller,switchAccount(){current=false;}};}
function response(url,data){const r=Response.json(data);Object.defineProperty(r,'url',{value:String(url)});return r;}
for(const [label,change] of Object.entries({
 wrongAccount:v=>{v.accountId='user_Beta'},wrongFormat:v=>{v.format='cinegenius.team-working-document'},wrongVersion:v=>{v.version=2},wrongProject:v=>{v.project={...p,id:'20000000-0000-4000-8000-000000000001'}},
 unknownKey:v=>{v.signedUrl='https://private.invalid'},arrayPriority:v=>{v.items[0].priority=['normal']},arrayStatus:v=>{v.items[0].status=['open']},unknownItemKey:v=>{v.items[0].contact='SYNTHETIC'},
 missingItemKey:v=>{delete v.items[0].due},duplicateIds:v=>{v.items.push({...v.items[0]})},invalidRevision:v=>{v.items[0].revision=0},invalidCursor:v=>{v.nextCursor='not-a-uuid'},shortPageCursor:v=>{v.nextCursor=id},
 invalidDate:v=>{v.items[0].due={kind:'date',date:'2026-02-30',timeZone:'UTC'}},localInstant:v=>{v.items[0].due={kind:'instant',at:'2026-10-25T02:30',timeZone:'Europe/Berlin'}},
}))test('client rejects '+label,async()=>{const data=structuredClone(page());change(data);const f=setup(async url=>response(url,data));try{await assert.rejects(()=>f.c.list(p,'task'),e=>e.code==='invalid');}finally{f.controller.abort();}});
test('client rejects late response after explicit dispose',async()=>{
 let release;const f=setup(url=>new Promise(resolve=>{release=()=>resolve(response(url,page()))}));const pending=f.c.list(p,'task');f.c.dispose();release();await assert.rejects(()=>pending,e=>e.code==='accountChanged');
});
test('client rejects late response after account switch',async()=>{
 let release;const f=setup(url=>new Promise(resolve=>{release=()=>resolve(response(url,page()))}));const pending=f.c.list(p,'task');f.switchAccount();release();await assert.rejects(()=>pending,/switched account/);f.controller.abort();
});
test('client rejects older list when a new list completes first',async()=>{
 const releases=[];const f=setup(url=>new Promise(resolve=>{releases.push(()=>resolve(response(url,page())))}));const a=f.c.list(p,'task'),b=f.c.list(p,'task');releases[1]();await b;releases[0]();await assert.rejects(()=>a,e=>e.code==='changed');f.controller.abort();
});
test('civil dates, instants and free Unicode content remain locale-independent',()=>{
 assert.equal(planningDate('2028-02-29'),true);assert.equal(planningDate('2026-02-29'),false);assert.equal(planningInstant('2026-10-25T01:30:00.000Z'),true);assert.equal(planningTimeZone('Europe/Berlin'),true);assert.equal(planningTimeZone('+01:00'),false);
 const input={...task,title:'SYNTHETIC 日本語 Українська ñ',due:{kind:'date',date:'2026-12-10',timeZone:'Europe/Berlin'}};delete input.id;delete input.revision;assert.equal(planningInput('task',input),true);
});
test('legitimate Unicode page above old 512k limit remains readable',async()=>{
 const items=Array.from({length:50},(_,i)=>({...task,id:`10000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`,note:'漢'.repeat(4000)}));const f=setup(async url=>response(url,page({items})));try{assert.equal((await f.c.list(p,'task')).items.length,50);}finally{f.controller.abort();}
});
test('failed response parsing retains idempotency key and generated item ID',async()=>{
 const bodies=[];let first=true;const input={...task};delete input.id;delete input.revision;
 const f=setup(async(url,init)=>{const b=JSON.parse(init.body);bodies.push(b);if(first){first=false;return response(url,{...envelope,kind:'task',item:{...task,id:b.p.id,extra:true}});}return response(url,{...envelope,kind:'task',item:{...task,id:b.p.id}});});
 try{await assert.rejects(()=>f.c.createTask(p,input),e=>e.code==='invalid');await f.c.createTask(p,input);assert.equal(bodies[0].p.id,bodies[1].p.id);assert.equal(bodies[0].p.key,bodies[1].p.key);}finally{f.controller.abort();}
});
test('deadline null and unknown cost remain unknown; no invented defaults',()=>{
 const input={status:null,department:null,functionName:null,deployment:null,quantity:null,estimatedCost:null,responsibleUserId:null};assert.equal(planningInput('detail',input),true);
 for(const estimatedCost of [{amount:'20.123',currency:'EUR'},{amount:'0',currency:'USD'}])assert.equal(planningInput('detail',{...input,estimatedCost}),true);
 for(const estimatedCost of [{amount:'1,20',currency:'EUR'},{amount:'12',currency:'ABC'},{amount:12,currency:'EUR'},{amount:'-1',currency:'EUR'}])assert.equal(planningInput('detail',{...input,estimatedCost}),false);
});
test('retry with equivalent object property ordering retains the original create ID',async()=>{
 const input={...task};delete input.id;delete input.revision;const reordered=Object.fromEntries(Object.entries(input).reverse()),bodies=[];
 const f=setup(async(url,init)=>{const b=JSON.parse(init.body);bodies.push(b);if(bodies.length===1)throw Error('SYNTHETIC disconnect');return response(url,{...envelope,kind:'task',item:{...task,id:b.p.id}});});
 try{await assert.rejects(()=>f.c.createTask(p,input));await f.c.createTask(p,reordered);assert.equal(bodies[0].p.key,bodies[1].p.key);assert.equal(bodies[0].p.id,bodies[1].p.id);}finally{f.controller.abort();}
});
