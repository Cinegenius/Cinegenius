// Synthetic, local HTTP boundary counterexample. No provider or production calls.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const require=createRequire(root+'/package.json');
const ts=require('typescript');
const {NextResponse}=require('next/server');
function compile(file,mocks={}) {
 const mod={exports:{}};
 const js=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',js)(name=>{
  assert.ok(Object.hasOwn(mocks,name),'Unexpected import '+name);
  return mocks[name];
 },mod,mod.exports);
 return mod.exports;
}
const backend=compile(root+'/lib/messaging-backend.ts',{'./message-cursor':{}});
const attachments=compile(root+'/lib/message-attachments.ts');
const listing='10000000-0000-4000-8000-000000000001';
const chat='20000000-0000-4000-8000-000000000001';
const message='30000000-0000-4000-8000-000000000001';
test('an acknowledged own send can still be replayed after its offer becomes managed',async()=>{
 let assigned=false,rpcCalls=0;
 const payload={accountId:'synthetic_renter',receiver_id:'synthetic_owner',listing_id:listing,content:'Synthetic request',idempotencyKey:'synthetic-key-001'};
 const mocks={
  '@/lib/managed-services-server':{servicePublicRoutes:async()=>assigned?[{listing_id:listing,scope_id:chat,service:'location',country:'MX'}]:[]},
  '@/lib/native-push-worker':{scheduleNativePushAfterCommit(){throw Error('Replay must not push');}},
  '@/lib/message-attachments':attachments,
  '@/lib/support-identity':{SUPPORT_ACTOR_ID:'cinegenius-support'},
  '@/lib/db':{db:{rpc:async(name,args)=>{
   rpcCalls++;assert.equal(name,'start_direct_conversation');
   assert.equal(args.p_sender_id,payload.accountId);assert.equal(args.p_idempotency_key,payload.idempotencyKey);
   // The previously committed exact operation; no new write or changed permissions.
   return {data:{conversationId:chat,message:{id:message,content:payload.content},created:false},error:null};
  }}},
  '@/lib/auth':{requireAuth:async()=>({userId:payload.accountId})},
  '@/lib/rateLimit':{rateLimit:async()=>({allowed:true})},
  '@clerk/nextjs/server':{},'next/server':{NextResponse},'@/lib/email':{},
  '@/lib/message-read-state':{},'@/lib/unread-message-counts':{},
  'next-intl/server':{getTranslations:async()=>key=>key},
  '@/lib/messaging-backend':backend,'@/lib/native-contact-contract':{},
 };
 const route=compile(new URL('../app/api/conversations/route.ts',import.meta.url),mocks);
 const request=()=>({json:async()=>structuredClone(payload)});
 const before=await route.POST(request());
 assert.equal(before.status,200);assert.equal((await before.json()).replayed,true);assert.equal(rpcCalls,1);
 assigned=true;
 const after=await route.POST(request());
 console.log(JSON.stringify({beforeStatus:before.status,afterStatus:after.status,afterBody:await after.json(),rpcCalls}));
 assert.equal(after.status,200,'same own committed request must be acknowledged after assignment');
 assert.equal(rpcCalls,2);
});
