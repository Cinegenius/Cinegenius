import 'server-only';
import {db} from '@/lib/db';
import {teamStorageAbsence} from './work-team-storage-absence';

const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const ACCOUNT = /^[A-Za-z0-9_-]{3,128}$/;
const LIMIT = 20;
const PROVIDER_OBSERVATION_MS = 25_000;
const PHASE_OBSERVATION_MS = 75_000;
const reviews = ['provider_review', 'account_data_remaining', 'schema_changed'] as const;
type Review = typeof reviews[number];
type Context = {id:string;token:string;ownerId:string};
type Target = {id:string;bucket:'workspace-team-files'|'protected-media';path:string;revision:number};
type State = 'preparing'|'ready'|'review'|'targets'|'pending'|'confirmed'|'done';
type Envelope = {version:1;requestId:string;state:State;targets:Target[];notBefore:string|null;deferred:boolean;review?:Review;confirmed?:number};
export type TeamFileErasureStep = {state:'done'|'more'|'deferred'}|{state:'review';reason:Review};

/** A timeout means an unknown outcome; it never cancels or acknowledges removal. */
class TeamFileErasureUnavailable extends Error {
  constructor(){super('team_file_erasure_unavailable');}
}
function unavailable():never {throw new TeamFileErasureUnavailable();}
function record(value:unknown):value is Record<string,unknown> {
  return !!value && typeof value==='object' && !Array.isArray(value);
}
function target(value:unknown,ownerId:string):Target {
  if(!record(value)||Object.keys(value).sort().join(',')!=='bucket,id,path,revision'
    ||typeof value.id!=='string'||!UUID.test(value.id)||typeof value.path!=='string'
    ||!Number.isSafeInteger(value.revision)||Number(value.revision)<1)unavailable();
  if(value.bucket==='workspace-team-files'){
    const parts=value.path.split('/');
    if(parts.length!==3||!UUID.test(parts[0])||!UUID.test(parts[1])||parts[2]!=='original')unavailable();
  }else if(value.bucket==='protected-media'){
    const parts=value.path.split('/');
    if(parts.length!==2||parts[0]!==ownerId||!/^[a-f0-9]{32}\.(?:jpg|png|webp|heic)$/.test(parts[1]))unavailable();
  }else unavailable();
  return {id:value.id,bucket:value.bucket,path:value.path,revision:Number(value.revision)};
}
function envelope(value:unknown,context:Context):Envelope {
  if(!record(value)||value.version!==1||value.requestId!==context.id
    ||!['preparing','ready','review','targets','pending','confirmed','done'].includes(String(value.state))
    ||!Array.isArray(value.targets)||value.targets.length>LIMIT||typeof value.deferred!=='boolean')unavailable();
  const state=value.state as State;
  if(state==='pending'){
    if(value.deferred!==true||typeof value.notBefore!=='string'||!Number.isFinite(Date.parse(value.notBefore)))unavailable();
  }else if(value.deferred!==false||value.notBefore!==null)unavailable();
  if(state==='review'&&!reviews.includes(value.review as Review))unavailable();
  if(state==='confirmed'&&(!Number.isSafeInteger(value.confirmed)||Number(value.confirmed)<1||Number(value.confirmed)>LIMIT))unavailable();
  const targets=value.targets.map(item=>target(item,context.ownerId));
  if((state==='targets')!==(targets.length>0))unavailable();
  if(new Set(targets.map(item=>item.id)).size!==targets.length
    ||new Set(targets.map(item=>item.bucket+'/'+item.path)).size!==targets.length)unavailable();
  return {version:1,requestId:context.id,state,targets,notBefore:state==='pending'?value.notBefore as string:null,
    deferred:value.deferred,review:state==='review'?value.review as Review:undefined,
    confirmed:state==='confirmed'?Number(value.confirmed):undefined};
}
async function observed<T>(operation:()=>PromiseLike<T>,deadline:number):Promise<T> {
  let timer:ReturnType<typeof setTimeout>|undefined;
  const remaining=Math.min(PROVIDER_OBSERVATION_MS,deadline-Date.now());
  if(remaining<=0)unavailable();
  try{
    return await Promise.race([
      Promise.resolve().then(operation),
      new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new TeamFileErasureUnavailable()),remaining);}),
    ]);
  }finally{if(timer!==undefined)clearTimeout(timer);}
}

/** Internal phase of the existing Account request. Never gated by the file UI flag. */
export async function runAccountTeamFileErasure(context:Context):Promise<TeamFileErasureStep> {
  if(!UUID.test(context.id)||!UUID.test(context.token)||!ACCOUNT.test(context.ownerId))unavailable();
  const deadline=Date.now()+PHASE_OBSERVATION_MS;
  const rpc=async(action:string,payload:Record<string,unknown>={})=>{
    const result=await observed(()=>db.rpc('workspace_team_file_erasure',{
      p_request:context.id,p_token:context.token,p_action:action,p_payload:payload,
    }),deadline);
    if(!result||result.error)unavailable();
    return envelope(result.data,context);
  };
  const review=(value:Envelope):TeamFileErasureStep=>({state:'review',reason:value.review!});
  const prepared=await rpc('prepare',{limit:LIMIT});
  if(prepared.state==='review')return review(prepared);
  // A previous claim may have finished this phase before generic cleanup yielded.
  // SQL validates the persisted completion under the current request/lease again.
  if(prepared.state==='done')return {state:'done'};
  if(prepared.state==='preparing')return {state:'more'};
  if(prepared.state!=='ready')unavailable();
  const batch=await rpc('next',{limit:LIMIT});
  if(batch.state==='review')return review(batch);
  // This response has already released the same Account lease in SQL.
  if(batch.state==='pending')return {state:'deferred'};
  if(batch.state==='targets'){
    const groups=new Map<Target['bucket'],Target[]>();
    for(const item of batch.targets)groups.set(item.bucket,[...(groups.get(item.bucket)??[]),item]);
    for(const [bucket,targets] of groups){
      const storage=db.storage.from(bucket);
      const removed=await observed(()=>storage.remove(targets.map(item=>item.path)),deadline);
      if(!removed||removed.error)unavailable();
      for(const item of targets){
        const metadata=await observed(()=>storage.info(item.path),deadline);
        if(!teamStorageAbsence(metadata))unavailable();
      }
      // All bindings come unchanged from this leased, strictly validated manifest.
      const confirmed=await rpc('confirm',{targets});
      if(confirmed.state!=='confirmed'||confirmed.confirmed!==targets.length)unavailable();
    }
    return {state:'more'};
  }
  if(batch.state!=='ready')unavailable();
  const finished=await rpc('finish');
  if(finished.state==='review')return review(finished);
  if(finished.state==='pending')return {state:'deferred'};
  if(finished.state!=='done')unavailable();
  return {state:'done'};
}
