import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url),{NextResponse}=require('next/server');
function fixture({signedIn=true,cleanupFails=false}={}){
 const calls=[];class ErasureError extends Error{constructor(status=503){super('unavailable');this.status=status}}
 const receipt={id:'11111111-1111-4111-8111-111111111111',state:'pending',requestedAt:'2026-11-30T20:00:00Z'};
 const mocks={
  'next-intl/server':{getTranslations:async()=>key=>key},
  '@/lib/auth':{requireAuth:async()=>signedIn?{userId:'own-account'}:NextResponse.json({error:'unauthorized'},{status:401})},
  '@/lib/account-erasure':{ERASURE_HEADERS:{'Cache-Control':'private, no-store'},erasureSummary:()=>receipt},
  '@/lib/request-origin':{trustedMutationOrigin:({origin})=>origin==='https://www.cinegenius.co'},
  '@/lib/account-erasure-server':{ErasureError,requestErasure:async id=>{calls.push(['durable-account-and-shots',id]);if(cleanupFails)throw new ErasureError();return receipt}},
  '@/lib/db':{db:{from:table=>({delete:()=>({eq:(field,id)=>{calls.push(['delete',table,field,id]);return Promise.resolve({error:null})},or:value=>{calls.push(['delete',table,value]);return Promise.resolve({error:null})}})})}},
  '@clerk/nextjs/server':{clerkClient:async()=>({users:{deleteUser:async id=>calls.push(['clerk',id])}})},'next/server':{NextResponse}
 };
 const code=ts.transpileModule(readFileSync('app/api/account/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};
 new Function('require','module','exports',code)(id=>{if(!mocks[id])throw Error('Unexpected dependency '+id);return mocks[id]},mod,mod.exports);
 return {calls,remove:()=>mod.exports.DELETE(new Request('https://www.cinegenius.co/api/account',{method:'DELETE',headers:{Origin:'https://www.cinegenius.co','X-Account-Id':'own-account'}}))};
}
test('central acceptance queues own Shots and never mistakes the receipt for physical or identity deletion',async()=>{
 const denied=fixture({signedIn:false});assert.equal((await denied.remove()).status,401);assert.deepEqual(denied.calls,[]);
 const failed=fixture({cleanupFails:true});assert.equal((await failed.remove()).status,503);assert.deepEqual(failed.calls,[['durable-account-and-shots','own-account']]);
 const success=fixture();assert.equal((await success.remove()).status,202);assert.deepEqual(success.calls[0],['durable-account-and-shots','own-account']);assert.equal(success.calls.length,1);assert.equal(success.calls.some(call=>call[0]==='clerk'||call[0]==='delete'),false);
 assert.equal(success.calls.some(call=>call[0]==='delete'&&call[1]==='projects'),false);
});
