import 'server-only';
import {createHash} from 'node:crypto';
import {auth,clerkClient} from '@clerk/nextjs/server';
import {db} from '@/lib/db';
import {PROTECTED_MEDIA_BUCKET,protectedMediaUrl} from '@/lib/protected-media';
import {ReviewError} from '@/lib/admin-review-server';

export async function serviceMediaSession(userId:string){
 const session=await auth();
 if(session.userId!==userId||!session.sessionId)throw new ReviewError('forbidden',403);
 return {userId,sessionId:session.sessionId,hash:createHash('sha256').update(session.sessionId).digest('hex')};
}
export async function revalidateServiceMediaSession(before:Awaited<ReturnType<typeof serviceMediaSession>>){
 const current=await serviceMediaSession(before.userId);
 if(current.sessionId!==before.sessionId)throw new ReviewError('forbidden',403);
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const session=await Promise.race([(await clerkClient()).sessions.getSession(current.sessionId),new Promise<null>(resolve=>{timer=setTimeout(()=>resolve(null),6000);})]);
  if(!session)throw new ReviewError('loadError',503);
  if(session.id!==before.sessionId||session.userId!==before.userId||session.status!=='active'||!Number.isFinite(session.expireAt)||session.expireAt<=Date.now())throw new ReviewError('forbidden',403);
 }catch(e){if(e instanceof ReviewError)throw e;throw new ReviewError('loadError',503);}finally{clearTimeout(timer);}
}

/** Only after uploadBegin has verified this exact actor/session/journal tuple.
 * Reconciles a lost HTTP acknowledgement without weakening the normal reader. */
export async function confirmCommittedServiceUpload(id:string,owner:string,path:string,hash:string){
 const url=protectedMediaUrl(path);
 const {data,error}=await db.from('media_assets').select('owner_user_id,reference_url,content_sha256,source_type,source_id').eq('storage_path',path).maybeSingle();
 if(error)throw new ReviewError('loadError',503);
 if(!data||data.owner_user_id!==owner||data.reference_url!==url||data.content_sha256!==hash||data.source_type!=='listing'||data.source_id!==id)throw new ReviewError('sourceMismatch',403);
 const result=await db.storage.from(PROTECTED_MEDIA_BUCKET).download(path);
 if(result.error||!result.data||result.data.size>25*1024*1024)throw new ReviewError('loadError',503);
 const bytes=new Uint8Array(await result.data.arrayBuffer());
 if(createHash('sha256').update(bytes).digest('hex')!==hash)throw new ReviewError('loadError',503);
 return url;
}
