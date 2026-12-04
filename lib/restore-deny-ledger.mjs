import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
const hash=b=>createHash('sha256').update(b).digest('hex');
const canonical=v=>Buffer.from(JSON.stringify(v));
const same=(a,b)=>a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(v);
export class RestoreLedgerUnavailable extends Error {constructor(){super('external_restore_ledger_unavailable');}}
/** Immutable minimal intents. An intent is NOT database acceptance, deletion
 * completion or authority. The real caller reads the canonical snapshot under
 * its existing lock, waits for every intent without holding that lock, then
 * rechecks current session/scope and the complete snapshot before DB acceptance.
 * Restore treats early intents conservatively as quarantine, never current deletion.
 * No absence, timeout or partial batch can be turned into a delete receipt. */
export function createRestoreDenyLedger(config,io){
 if(!config||!uuid(config.ledgerID)||(typeof config.projectID!=='string'||!/^prj_[A-Za-z0-9]{1,128}$/.test(config.projectID))||!Buffer.isBuffer(config.hmacKey)||config.hmacKey.length<32)throw new RestoreLedgerUnavailable();
 const ledgerID=config.ledgerID,projectID=config.projectID;
 const identityPath='restore-deny-v1/'+ledgerID+'/identity.json';
 const hmacKey=Buffer.from(config.hmacKey);
 // A wrong key must fail identity verification, never become an empty ledger.
 const keyID=createHmac('sha256',hmacKey).update('cinegenius.restore-ledger-key-v1:'+ledgerID+':'+projectID).digest('hex');
 const identity=canonical({version:1,kind:'cinegenius.restore-deny-ledger',ledgerID,projectID,scheme:'hmac-sha256-v1',keyID});
 function describe(scope){
  if(!scope||typeof scope!=='object'||Array.isArray(scope))throw new RestoreLedgerUnavailable();
  const account=scope.kind==='account',team=scope.kind==='team',keys=Object.keys(scope).sort();
  if(!['account','team','folder','file'].includes(scope.kind)||JSON.stringify(keys)!==JSON.stringify((account||team?['id','kind']:['id','kind','teamID']).sort())||typeof scope.id!=='string'||(account?!/^[A-Za-z0-9_-]{1,128}$/.test(scope.id):!uuid(scope.id))||(!account&&!team&&!uuid(scope.teamID)))throw new RestoreLedgerUnavailable();
  const subject=account||team?{kind:scope.kind,id:scope.id}:{kind:scope.kind,teamID:scope.teamID,id:scope.id};
  const subjectHash=createHmac('sha256',hmacKey).update(canonical(subject)).digest('hex');
  const bytes=canonical({version:1,kind:'cinegenius.restore-intent',ledgerID,projectID,scopeKind:scope.kind,subjectHash});
  return {path:'restore-deny-v1/'+ledgerID+'/intents/'+subjectHash+'.json',bytes,subjectHash,scopeKind:scope.kind};
 }
 async function probe(){try{const value=await io.readFresh(identityPath);if(!value||!same(value,identity))throw new RestoreLedgerUnavailable();}catch{throw new RestoreLedgerUnavailable();}}
 async function inspect(scope){await probe();const target=describe(scope);try{const value=await io.readFresh(target.path);if(value===null)return {state:'none',subjectHash:target.subjectHash};if(!same(value,target.bytes))throw new RestoreLedgerUnavailable();return {state:'recorded',subjectHash:target.subjectHash};}catch{throw new RestoreLedgerUnavailable();}}
 async function recordIntent(scope){
  const target=describe(scope);await probe();
  return recordTarget(target);
 }
 async function recordTarget(target){
  try{
   const before=await io.readFresh(target.path);if(before!==null&&!same(before,target.bytes))throw new RestoreLedgerUnavailable();
   if(before===null){try{await io.writeImmutable(target.path,target.bytes);}catch{/* A lost write ACK is resolved only by fresh positive bytes below. */}
    const after=await io.readFresh(target.path);if(after===null||!same(after,target.bytes))throw new RestoreLedgerUnavailable();
   }
   return {version:1,state:'recorded',ledgerID,projectID,scopeKind:target.scopeKind,subjectHash:target.subjectHash,contentSHA256:hash(target.bytes)};
  }catch{throw new RestoreLedgerUnavailable();}
 }
 async function recordMany(scopes){
  if(!Array.isArray(scopes)||scopes.length<1||scopes.length>2000)throw new RestoreLedgerUnavailable();
  const unique=[...new Map(scopes.map(s=>{const target=describe(s);return [target.subjectHash,target]})).values()],results=new Array(unique.length);let next=0,failed=false;const deadline=Date.now()+80_000;
  await probe();const outcomes=await Promise.allSettled(Array.from({length:Math.min(4,unique.length)},async()=>{for(;;){if(failed)return;const i=next++;if(i>=unique.length)return;if(Date.now()>deadline-8000){failed=true;throw new RestoreLedgerUnavailable();}try{results[i]=await recordTarget(unique[i]);}catch{failed=true;throw new RestoreLedgerUnavailable();}}}));
  if(failed||outcomes.some(v=>v.status==='rejected')||results.some(v=>!v)||next<unique.length)throw new RestoreLedgerUnavailable();return results;
 }
 return Object.freeze({probe,inspect,recordIntent,recordMany,identityForProvisioning:()=>({path:identityPath,bytes:Buffer.from(identity)})});
}

/** Adapter to the documented private Blob SDK. No store creation, environment
 * mutation, token logging, public URLs, cache hits or overwrite operation. */
export function createPrivateBlobRestoreIO(sdk,{token,expectedOrigin,timeoutMs=7000}){
 let origin;try{origin=new URL(expectedOrigin);}catch{throw new RestoreLedgerUnavailable();}
 if(origin.protocol!=='https:'||origin.origin!==expectedOrigin||!/^[-a-z0-9]+\.private\.blob\.vercel-storage\.com$/.test(origin.hostname)||!token||typeof sdk?.get!=='function'||typeof sdk?.put!=='function')throw new RestoreLedgerUnavailable();
 function path(p){if(typeof p!=='string'||!/^restore-deny-v1\/[a-f0-9-]{36}\/(identity\.json|intents\/[a-f0-9]{64}\.json)$/.test(p))throw new RestoreLedgerUnavailable();return p;}
 return Object.freeze({
  async readFresh(p){
   p=path(p);const value=await sdk.get(p,{access:'private',token,useCache:false,abortSignal:AbortSignal.timeout(timeoutMs)});
   if(value===null)return null;
   if(value.statusCode!==200||!value.stream||value.blob?.pathname!==p||new URL(value.blob.url).href!==expectedOrigin+'/'+p||!Number.isSafeInteger(value.blob.size)||value.blob.size<1||value.blob.size>4096||value.blob.contentType?.split(';')[0]!=='application/json')throw new RestoreLedgerUnavailable();
   const reader=value.stream.getReader(),parts=[];let size=0;try{for(;;){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>4096){await reader.cancel();throw new RestoreLedgerUnavailable();}parts.push(r.value);}}finally{reader.releaseLock();}
   if(size!==value.blob.size)throw new RestoreLedgerUnavailable();return Buffer.concat(parts);
  },
  async writeImmutable(p,bytes){p=path(p);if(!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>4096)throw new RestoreLedgerUnavailable();await sdk.put(p,bytes,{access:'private',token,addRandomSuffix:false,allowOverwrite:false,contentType:'application/json',abortSignal:AbortSignal.timeout(timeoutMs)});},
 });
}
