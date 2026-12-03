import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import {trustedMutationOrigin} from './request-origin.ts';
import {ERASURE_HEADERS,erasureSummary} from './account-erasure.ts';
const require=createRequire(import.meta.url),{NextResponse}=require('next/server');
function fixture({signedIn=true,cleanupFails=false}={}){
 const calls=[];class ErasureError extends Error{constructor(status=503){super('unavailable');this.status=status;}}
 const receipt={id:'11111111-1111-4111-8111-111111111111',state:'pending',requestedAt:'2026-12-03T00:00:00Z'};
 const mocks={
  'next-intl/server':{getTranslations:async()=>key=>key},'next/server':{NextResponse},
  '@/lib/auth':{requireAuth:async()=>signedIn?{userId:'own-account'}:NextResponse.json({error:'unauthorized'},{status:401})},
  '@/lib/request-origin':{trustedMutationOrigin},'@/lib/account-erasure':{ERASURE_HEADERS,erasureSummary},
  '@/lib/account-erasure-server':{ErasureError,requestErasure:async id=>{calls.push(['durable-account-with-shots',id]);if(cleanupFails)throw new ErasureError();return receipt;},erasureRPC:async()=>receipt}
 };
 const code=ts.transpileModule(readFileSync('app/api/account/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};
 new Function('require','module','exports',code)(id=>{assert.ok(mocks[id],'Unexpected direct cleanup dependency '+id);return mocks[id]},mod,mod.exports);
 return {calls,remove:(headers={})=>mod.exports.DELETE(new Request('https://www.cinegenius.co/api/account',{method:'DELETE',headers:{Origin:'https://www.cinegenius.co','X-Account-Id':'own-account',...headers}}))};
}
test('account route cannot bypass the durable central own-Shots and reminder cleanup acknowledgement',async()=>{
 const denied=fixture({signedIn:false});assert.equal((await denied.remove()).status,401);assert.deepEqual(denied.calls,[]);
 const failed=fixture({cleanupFails:true});assert.equal((await failed.remove()).status,503);assert.deepEqual(failed.calls,[['durable-account-with-shots','own-account']]);
 const success=fixture(),response=await success.remove();assert.equal(response.status,202);assert.deepEqual(success.calls,[['durable-account-with-shots','own-account']]);
 const body=await response.json();assert.equal(body.accepted,true);assert.equal(body.request.state,'pending');assert.equal(body.success,undefined);assert.match(response.headers.get('cache-control'),/private, no-store/);
});
test('account switch and foreign origin cannot start any cleanup',async()=>{
 for(const [headers,status]of [[{'X-Account-Id':'another-account'},409],[{Origin:'https://outside.example.test'},403]]){const f=fixture();assert.equal((await f.remove(headers)).status,status);assert.deepEqual(f.calls,[]);}
});
