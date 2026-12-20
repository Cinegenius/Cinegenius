import test from 'node:test';
import assert from 'node:assert/strict';
import {filmjournalAccountFixture} from './filmjournal-account-test-fixture.mjs';

const member = () => ({isLoaded:true,isSignedIn:true,userId:'owner-a',sessionId:'session-a',getToken:()=>null});
const active = () => ({id:'session-a',status:'active',user:{id:'owner-a'},currentTask:null});
const cases = [
  ['auth loading', a=>{a.isLoaded=false}, undefined, true],
  ['session loading', ()=>{}, undefined, false],
  ['missing session', ()=>{}, null, true],
  ['different session user', ()=>{}, {...active(),user:{id:'owner-b'}}, true],
  ['different session ID', ()=>{}, {...active(),id:'session-b'}, true],
  ['ended session', ()=>{}, {...active(),status:'ended'}, true],
  ['active session with task', ()=>{}, {...active(),currentTask:{key:'choose-organization'}}, true],
  ['pending task', a=>{a.isSignedIn=false;a.userId=null;a.sessionId=null}, {...active(),status:'pending',currentTask:{key:'choose-organization'}}, true],
  ['guest auth with retained session', a=>{a.isSignedIn=false;a.userId=null;a.sessionId=null}, active(), true],
];
for (const [name,change,session,loaded] of cases) test('Native43 withholds reader identity: '+name,()=>{
  const auth=member();change(auth);const f=filmjournalAccountFixture(()=>auth,()=>true);f.session(session,loaded);
  const result=f.exports.useFilmjournalAccount();
  assert.equal(result.userId,null);assert.equal(result.sessionId,null);assert.equal(result.isLoaded,false);assert.equal(result.isSignedIn,false);
  assert.equal(auth.getToken,result.getToken,'Only the reader snapshot changes; Clerk is not mutated');
});
for(const state of ['member','guest'])test('Native43 preserves matching '+state,()=>{
  const auth=state==='member'?member():{isLoaded:true,isSignedIn:false,userId:null,sessionId:null};
  const f=filmjournalAccountFixture(()=>auth,()=>true);assert.equal(f.exports.useFilmjournalAccount(),auth);
});
for(const [name,change,session,loaded] of cases)test('Native42/website retain original auth object: '+name,()=>{
  const auth=member();change(auth);const f=filmjournalAccountFixture(()=>auth,()=>false);f.session(session,loaded);
  assert.equal(f.exports.useFilmjournalAccount(),auth);
});
test('matching restoration and a second account use only their current IDs',()=>{
  let auth=member();const f=filmjournalAccountFixture(()=>auth,()=>true);
  f.session({...active(),user:{id:'owner-b'}});assert.equal(f.exports.useFilmjournalAccount().userId,null);
  f.session(undefined);assert.equal(f.exports.useFilmjournalAccount().userId,'owner-a');
  auth={...auth,userId:'owner-b',sessionId:'session-b'};assert.equal(f.exports.useFilmjournalAccount().userId,'owner-b');
  assert.equal(f.exports.useFilmjournalAccount().sessionId,'session-b');
});
