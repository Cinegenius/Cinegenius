import {createHash} from 'node:crypto';
import {teamFileUUID,teamFileHash} from './work-team-files';
import type {RestoreScope} from './restore-deny-ledger.mjs';
const record=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const kinds=['team','folder','file','account'] as const;
export type RestoreReplayIO={assertMaintenance:()=>Promise<void>;probeLedger:()=>Promise<void>;page:(kind:typeof kinds[number],cursor:string|null)=>Promise<unknown>;inspect:(scope:RestoreScope)=>Promise<{state:'none'|'recorded';subjectHash:string}>;quarantine:(scope:RestoreScope,subjectHash:string)=>Promise<unknown>};
function fail():never{throw Error('restore_replay_unverified');}
/** Outside DB maintenance is mandatory before any restored inventory is read.
 * Positive early intents quarantine for review; no deletion/completion is issued.
 * A second complete inventory pass detects concurrent scope changes. This never
 * turns traffic on, grants access or automatically releases a quarantined team. */
export async function replayRestoreQuarantine(io:RestoreReplayIO){
 await io.assertMaintenance();await io.probeLedger();
 const counts:Record<string,number>={},quarantined:Record<string,number>={};
 async function scan(apply:boolean){const hash=createHash('sha256');
  for(const kind of kinds){let cursor:string|null=null;let count=0;
   for(let page=0;;page++){
    if(page>=1000)fail();await io.assertMaintenance();const value=await io.page(kind,cursor);
    if(!record(value)||value.version!==1||value.kind!=='restore_scope_page'||Object.keys(value).sort().join(',')!=='kind,nextCursor,scopes,version'||!Array.isArray(value.scopes)||value.scopes.length>50||(value.nextCursor!==null&&typeof value.nextCursor!=='string'))fail();
    const scopes:RestoreScope[]=[];let last:string|null=cursor;
    for(const v of value.scopes){
     if(!record(v)||v.kind!==kind||typeof v.id!=='string'||(kind==='account'?!/^[A-Za-z0-9_-]{1,128}$/.test(v.id):!teamFileUUID(v.id))||(last!==null&&v.id<=last))fail();
     const nested=kind==='folder'||kind==='file';if(Object.keys(v).sort().join(',')!==(nested?'id,kind,teamID':'id,kind')||nested&&!teamFileUUID(v.teamID))fail();
     const scope:RestoreScope=nested?{kind,id:v.id,teamID:v.teamID as string}:{kind,id:v.id};scopes.push(scope);last=v.id;hash.update(JSON.stringify(scope)+'\n');count++;
    }
    if(value.nextCursor!==null&&(value.scopes.length!==50||value.nextCursor!==last||value.nextCursor===cursor))fail();
    if(apply){let next=0;const outcomes=await Promise.allSettled(Array.from({length:Math.min(4,scopes.length)},async()=>{for(;;){const index=next++;if(index>=scopes.length)return;const scope=scopes[index],proof=await io.inspect(scope);if(!['none','recorded'].includes(proof.state)||!teamFileHash(proof.subjectHash))fail();if(proof.state==='recorded'){const ack=await io.quarantine(scope,proof.subjectHash);if(!record(ack)||ack.quarantined!==true)fail();quarantined[kind]=(quarantined[kind]??0)+1;}}}));if(outcomes.some(v=>v.status==='rejected'))fail();}
    if(value.nextCursor===null)break;cursor=value.nextCursor;
   }
   if(apply)counts[kind]=count;else if(counts[kind]!==count)fail();
  }return hash.digest('hex');
 }
 const before=await scan(true),after=await scan(false);if(before!==after)fail();await io.probeLedger();await io.assertMaintenance();
 return {version:1,kind:'restore_quarantine_review',inventorySHA256:after,counts,quarantined,readyForOperatorReview:true,trafficReleased:false,deletionCompleted:false};
}
