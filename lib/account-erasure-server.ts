import 'server-only';
import {createHmac,createHash} from 'node:crypto';
import {auth} from '@clerk/nextjs/server';
import {appRestoreLedger} from './app-restore-ledger';
import {revalidateRestoreSession} from './work-team-restore-server';
import {eraseCountryAdminAccount} from './country-admin-erasure';
import {db} from '@/lib/db';
import {clerkClient} from '@clerk/nextjs/server';
import {erasureId,erasureSummary,ownedPreview} from './account-erasure';
import {ACCOUNT_ERASURE_BUCKETS, accountErasureFiles} from './account-erasure-files';
import {appLocale,DEFAULT_EMAIL_LOCALE} from './i18n/locales';
import {isConfiguredAdmin} from './admin-policy';
import {sendErasureNotice,sendErasureAlert} from './account-erasure-email';
import {runAccountTeamFileErasure} from './account-team-files-erasure-server';

export class ErasureError extends Error {
  constructor(public status=503) { super('account_erasure_unavailable'); }
}
export async function erasureRPC(actor: string, action: string, id: string | null=null, payload: Record<string, unknown>={}) {
  const {data,error}=await db.rpc('account_erasure',{p_actor:actor,p_action:action,p_id:id,p_payload:payload});
  if(error) throw new ErasureError(error.code==='PT409'?409:error.code==='PT404'?404:error.code==='PT400'?400:503);
  return data;
}
async function clearSetupReminders(accountId: string) {
  const result=await db.from('setup_reminder_members').delete().eq('user_id',accountId);
  if(result.error)throw new ErasureError();
}
export async function previewOwnedContent(accountId: string) {
  if (isConfiguredAdmin(accountId,process.env.ADMIN_USER_IDS)) return null;
  const {data,error}=await db.rpc('account_owned_content',{p_actor:accountId,p_confirm:null});
  if (error || !ownedPreview(data)) throw new ErasureError();
  return data;
}

export async function reviewQueue(filter:string,after:string|null) {
  const {data,error}=await db.rpc('account_review_queue',{p_filter:filter,p_after:after});
  if (error || !Array.isArray(data?.requests) || !data.counts) throw new ErasureError();
  const rows = data.requests.slice(0,50) as {id:string;owner_id:string;active_removed_at:string|null}[];
  const ids = rows.filter(row=>!row.active_removed_at).map(row=>row.owner_id);
  // Never persist or recreate identity details for erased users.
  const labels = new Map<string,string>();
  if (ids.length) {
    try {
      const users = await (await clerkClient()).users.getUserList({userId:ids,limit:50});
      for (const user of users.data) {
        const email=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId && e.verification?.status==='verified');
        const label=[user.firstName,user.lastName].filter(Boolean).join(' ') || email?.emailAddress;
        if (label) labels.set(user.id,label);
      }
    } catch { /* The queue remains usable when identity lookup is unavailable. */ }
  }
  return {counts:data.counts,nextCursor:data.requests.length>50?rows[49].id:null,
    requests:rows.map(({owner_id,...row})=>({...row,label:row.active_removed_at?null:labels.get(owner_id)??null}))};
}

export async function requestErasure(accountId: string, source: 'member' | 'deleted_webhook'='member', ownedVersion?: string) {
  if(!['member','deleted_webhook'].includes(source)||typeof accountId!=='string'||!/^[A-Za-z0-9_-]{3,128}$/.test(accountId))throw new ErasureError(400);
  let sessionHash:string|null=null;
  if(source==='member'){
    const current=await auth();if(current.userId!==accountId||!current.sessionId)throw new ErasureError(403);
    sessionHash=createHash('sha256').update(current.sessionId).digest('hex');
  }
  // Existing positive requests need no new outside write; a signed provider
  // deletion still records its identity transition through the original RPC.
  const prior=await erasureRPC(accountId,'read_own');
  if (ownedVersion !== undefined) {
    if (source!=='member' || !/^[0-9a-f]{64}$/.test(ownedVersion)) throw new ErasureError(400);
    if (prior!==null) throw new ErasureError(409);
    const preview=await previewOwnedContent(accountId);
    if (!preview || preview.version!==ownedVersion || !(preview.companies+preview.listings+preview.posts)) throw new ErasureError(409);
  }
  if(!erasureSummary(prior)){
    const proof=await appRestoreLedger().recordIntent({kind:'account',id:accountId});
    if(sessionHash){try{await revalidateRestoreSession({userId:accountId,sessionHash});}catch{throw new ErasureError(403);}}
    const ack=await db.rpc('workspace_team_file_restore_account_ack',{p_actor:accountId,p_subject_hash:proof.subjectHash});
    if(ack.error||ack.data?.acknowledged!==true)throw new ErasureError();
  }
  let value;
  if (ownedVersion !== undefined) {
    const {data,error}=await db.rpc('account_owned_content',{p_actor:accountId,p_confirm:ownedVersion});
    if (error) throw new ErasureError(error.code==='PT409'?409:503);
    value=data;
  } else {
    value=await erasureRPC(accountId,source==='deleted_webhook'?'external_deleted':'request');
  }
  if(!erasureSummary(value)) throw new ErasureError();
  // Preserve the live reminder cleanup after durable acceptance. A failed
  // acknowledgement is retried by the member and independently by the worker.
  await clearSetupReminders(accountId);
  return value;
}
function userMissing(cause: unknown) {
  return !!cause && typeof cause==='object' && 'status' in cause && cause.status===404
    && 'errors' in cause && Array.isArray(cause.errors)
    && cause.errors.some(error=>error && typeof error==='object' && error.code==='resource_not_found');
}
/** Bounded work, durable leases and no raw provider errors or user content in logs. */
export async function runAccountErasure(id?: string) {
  const actor='erasure_worker';
  const claim=await erasureRPC(actor,'claim',id??null);
  if(claim===null || claim?.disabled===true) return {status:claim?.disabled?'disabled':'idle'};
  if(!erasureId(claim.id)||!erasureId(claim.token)||typeof claim.ownerId!=='string'||!/^[A-Za-z0-9_-]{3,128}$/.test(claim.ownerId)
    ||!['running','waiting','needs_review'].includes(claim.state)||typeof claim.identityDeleted!=='boolean'||typeof claim.identityReady!=='boolean')throw new ErasureError();
  const rpc=(action:string,payload:Record<string,unknown>={})=>erasureRPC(actor,action,claim.id,{...payload,token:claim.token});
  const review=async(reason:string)=>{await rpc('review_required',{reason});return {status:'needs_review'};};
  try {
    if(claim.state==='needs_review'){await sendErasureAlert(claim.id);await rpc('alert_sent');return {status:'needs_review'};}
    if(isConfiguredAdmin(claim.ownerId,process.env.ADMIN_USER_IDS))return review('provider_review');
    await clearSetupReminders(claim.ownerId);
    await eraseCountryAdminAccount(claim.ownerId);
    if(claim.state==='waiting') {
      const notice=await rpc('notice',{activeNoticeVersion:2});
      if(notice?.review)return review(notice.review);
      if(notice?.ready!==true || (notice.kind!=='active' && notice.kind!=='complete'))throw new ErasureError();
      if(notice.kind==='active')await sendErasureNotice(claim.id,notice);
      // The existing RPC also owns the retention-gated transition to completed.
      // For 'complete' it records only completion and clears the recipient.
      const result=await rpc('notice_sent',{kind:notice.kind,activeNoticeVersion:2});
      if(result?.state!==(notice.kind==='active'?'waiting':'completed'))throw new ErasureError();
      return {status:result.state};
    }
    // The durable request atomically hides/binds Shots. Their existing worker
    // must also finish its delayed repair checks before identity deletion.
    const shots=await rpc('shots_status');
    if(shots?.requestId!==claim.id||!['done','pending','review'].includes(shots?.state))throw new ErasureError();
    if(shots.state==='review')return review('provider_review');
    if(shots.state==='pending'){await rpc('continue');return {status:'pending'};}
    const teamFiles=await runAccountTeamFileErasure(claim);
    if(teamFiles.state==='review')return review(teamFiles.reason);
    if(teamFiles.state==='deferred')return {status:'pending'};
    if(teamFiles.state==='more'){await rpc('continue');return {status:'pending'};}
    if(teamFiles.state!=='done')throw new ErasureError();
    const services=await db.rpc('account_erasure_service_inventory',{p_id:claim.id,p_token:claim.token});
    if(services.error)throw new ErasureError();
    if(services.data?.state==='review'&&['schema_changed','account_data_remaining'].includes(services.data.reason))return review(services.data.reason);
    if(services.data?.state!=='done')throw new ErasureError();
    const prepared=await rpc('prepare');
    if(prepared?.review)return review(prepared.review);
    // Validate the database manifest again before any irreversible provider call.
    const files=accountErasureFiles(prepared?.files,claim.ownerId);
    for(const bucket of ACCOUNT_ERASURE_BUCKETS){
      const batch=files.filter(file=>file.bucket===bucket);
      if(!batch.length)continue;
      const removed=await db.storage.from(bucket).remove(batch.map(file=>file.path));
      if(removed.error)throw new ErasureError();
      await rpc('files_removed',{files:batch});
    }
    const key=process.env.OPENAI_API_KEY?.trim();
    const rateDigests=key?['genie:user:','native-genie:'].map(prefix=>createHmac('sha256',key).update(prefix+claim.ownerId).digest('hex')):[];
    const cleaned=await rpc('cleanup',{rateDigests});
    if(cleaned?.review)return review(cleaned.review);
    if(cleaned?.more){await rpc('continue');return {status:'pending'};}
    if(cleaned?.ready!==true)throw new ErasureError();
    // A signed deletion may arrive before we could save a verified address.
    // Never infer newsletter ownership from an ID or target a replacement login.
    const external=claim.identityDeleted&&!claim.identityReady;
    if(external&&claim.externalDeletedConfirmed!==true)return review('provider_review');
    const clerk=await clerkClient();
    let user;
    let missing=false;
    try{user=await clerk.users.getUser(claim.ownerId);}
    catch(cause){if(!userMissing(cause))throw cause;missing=true;}
    if(external&&!missing)return review('provider_review');
    if(!user&&!missing)throw new ErasureError();
    if(missing&&!claim.identityReady&&!external)return review('provider_review');
    if(user&&!claim.identityReady) {
      if(user.id!==claim.ownerId)throw new ErasureError();
      const emails=user.emailAddresses.map(value=>value.emailAddress.toLowerCase());
      if(emails.length){
        const subscriptions=await db.from('newsletter_subscriptions').select('id').in('email',emails).limit(1);
        if(subscriptions.error)throw new ErasureError();
        if(subscriptions.data?.length)return review('provider_review');
      }
      const primary=user.emailAddresses.find(value=>value.id===user.primaryEmailAddressId&&value.verification?.status==='verified');
      if(!primary)return review('provider_review');
      await rpc('identity_prepare',{email:primary.emailAddress,locale:appLocale(user.locale)
        ??appLocale(user.privateMetadata?.cinegeniusLocale)??appLocale(user.unsafeMetadata?.cinegeniusLocale)??DEFAULT_EMAIL_LOCALE});
    }
    if(user){
      try {const removed=await clerk.users.deleteUser(claim.ownerId);if(removed.id!==claim.ownerId)throw new ErasureError();}
      catch(cause){if(!userMissing(cause))throw cause;}
    }
    const result=await rpc('identity_deleted',external?{externalMissing:true}:{});
    if(result?.review)return review(result.review);
    if(result?.state!=='waiting')throw new ErasureError();
    return {status:'waiting'};
  } catch {
    await rpc('failed').catch(()=>{}); // An expired lease is recovered by the scheduler.
    throw new ErasureError();
  }
}

/** One scheduled invocation stays bounded; exceptions cannot stall later accounts. */
export async function runAccountErasureBatch(){
 const counts:Record<string,number>={};const started=Date.now();
 for(let index=0;index<5&&Date.now()-started<100_000;index++){
  try{const result=await runAccountErasure();counts[result.status]=(counts[result.status]??0)+1;if(['idle','disabled'].includes(result.status))break;}
  catch{counts.failed=(counts.failed??0)+1;}
 }
 return {counts};
}
