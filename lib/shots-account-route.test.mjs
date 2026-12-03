import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url),{NextResponse}=require('next/server');
function fixture({signedIn=true,cleanupFails=false,reminderCleanupFails=false,countryCleanupFails=false}={}){
 const calls=[];
 const mocks={
  'next-intl/server':{getTranslations:async()=>key=>key},
  '@/lib/auth':{requireAuth:async()=>signedIn?{userId:'own-account'}:NextResponse.json({error:'unauthorized'},{status:401})},
  '@/lib/country-admin-erasure':{eraseCountryAdminAccount:async id=>{calls.push(['country-cleanup',id]);if(countryCleanupFails)throw Error('synthetic failure');}},
  '@/lib/shots-account':{eraseShotsForAccount:async id=>{calls.push(['durable-shots',id]);if(cleanupFails)throw Error('synthetic failure')}},
  '@/lib/db':{db:{from:table=>({delete:()=>({eq:(field,id)=>{calls.push(['delete',table,field,id]);return Promise.resolve({error:reminderCleanupFails&&table==='setup_reminder_members'?{message:'synthetic reminder cleanup failure'}:null})},or:value=>{calls.push(['delete',table,value]);return Promise.resolve({error:null})}})})}},
  '@clerk/nextjs/server':{clerkClient:async()=>({users:{deleteUser:async id=>calls.push(['clerk',id])}})},'next/server':{NextResponse}
 };
 const code=ts.transpileModule(readFileSync('app/api/account/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,mod={exports:{}};
 new Function('require','module','exports',code)(id=>{if(!mocks[id])throw Error('Unexpected dependency '+id);return mocks[id]},mod,mod.exports);
 return {calls,remove:mod.exports.DELETE};
}
test('account deletion cannot proceed without a durable own-Shots cleanup acknowledgement',async()=>{
 const denied=fixture({signedIn:false});assert.equal((await denied.remove()).status,401);assert.deepEqual(denied.calls,[]);
 const failed=fixture({cleanupFails:true});assert.equal((await failed.remove()).status,503);assert.deepEqual(failed.calls,[['durable-shots','own-account']]);
 const success=fixture();assert.equal((await success.remove()).status,200);assert.deepEqual(success.calls[0],['durable-shots','own-account']);assert.deepEqual(success.calls.at(-1),['clerk','own-account']);
 assert.deepEqual(success.calls[2],['delete','setup_reminder_members','user_id','own-account']);
 assert.equal(success.calls.some(call=>call[0]==='delete'&&call[1]==='projects'),false);
});
test('the current reminder cleanup still stops account removal after a durable Shots request',async()=>{
 const failed=fixture({reminderCleanupFails:true});
 assert.equal((await failed.remove()).status,503);
 assert.deepEqual(failed.calls,[['durable-shots','own-account'],['country-cleanup','own-account'],['delete','setup_reminder_members','user_id','own-account']]);
});

test('country data cleanup failure never deletes the identity or acknowledges completion',async()=>{
 const f=fixture({countryCleanupFails:true});assert.equal((await f.remove()).status,503);
 assert.deepEqual(f.calls,[['durable-shots','own-account'],['country-cleanup','own-account']]);
});
