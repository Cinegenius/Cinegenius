import {getCurrentUser, isAdminSession} from '@/lib/auth';
import {db} from '@/lib/db';
import {canManageOrganization} from '@/lib/organization-access';
import {storeProtectedMedia} from '@/lib/protected-media-server';
import {protectedMediaUrl} from '@/lib/protected-media';
import {rateLimit} from '@/lib/rateLimit';
import {trustedMutationOrigin} from '@/lib/request-origin';
import {parseSchool} from '@/lib/schools';
import {clipResponse, schoolClipKey, SCHOOL_VIDEO_BUCKET} from '@/lib/school-video';
import {normalizeShotVideo, SHOT_VIDEO_MAX_BYTES} from '@/lib/shots-video';
import {buildStoragePath, validateUpload} from '@/lib/uploadGuard';

const headers = {'Cache-Control':'private, no-store'};
const reject = (status:number) => new Response(null,{status,headers});

export async function POST(request:Request) {
  const actor = await getCurrentUser();
  if (!actor) return reject(401);
  if (!trustedMutationOrigin({requestUrl:request.url, origin:request.headers.get('origin'), referer:request.headers.get('referer'), development:process.env.NODE_ENV === 'development'})) return reject(403);
  if (!(await rateLimit('school-clips:'+actor.userId, 12, 60)).allowed) return reject(429);
  const length = Number(request.headers.get('content-length'));
  if (!length || length > SHOT_VIDEO_MAX_BYTES + 16384) return reject(413);
  const form = await request.formData().catch(() => null);
  const video = form?.get('video'), poster = form?.get('poster');
  if (!(video instanceof File) || !(poster instanceof File) || video.type !== 'video/mp4' || video.size+poster.size > SHOT_VIDEO_MAX_BYTES) return reject(400);
  let bytes: Uint8Array;
  try { bytes = normalizeShotVideo(new Uint8Array(await video.arrayBuffer())); }
  catch { return reject(400); }
  const image = await validateUpload(poster, {maxBytes:SHOT_VIDEO_MAX_BYTES});
  if ('error' in image || image.mime !== 'image/webp') return reject(400);
  const path = buildStoragePath(actor.userId, image.ext);
  const key = schoolClipKey(protectedMediaUrl(path));
  if (!key) return reject(400);
  const bucket = db.storage.from(SCHOOL_VIDEO_BUCKET);
  const result = await bucket.upload(key, bytes, {contentType:'video/mp4', upsert:false, cacheControl:'0'});
  if (result.error) return reject(503);
  try {
    const url = await storeProtectedMedia(actor.userId,path,image.buffer,image.mime);
    return Response.json({url},{headers});
  } catch {
    await bucket.remove([key]);
    return reject(503);
  }
}

async function mayRead(poster:string) {
  const asset = await db.from('media_assets').select('owner_user_id,source_type,source_id').eq('reference_url',poster).maybeSingle();
  if (asset.error || !asset.data) return false;
  const {source_type, source_id, owner_user_id} = asset.data;
  if (source_type === null && source_id === null) return owner_user_id === (await getCurrentUser())?.userId;
  if (source_type !== 'organization' || !source_id) return false;
  const org = await db.from('organizations').select('moderation_status,school_details').eq('id',source_id).maybeSingle();
  if (org.error || !parseSchool(org.data?.school_details)?.media?.some(m => m.url === poster && m.video)) return false;
  if (org.data?.moderation_status === 'approved') return true;
  const actor = await getCurrentUser();
  return !!actor && (await canManageOrganization(source_id,actor.userId) || await isAdminSession());
}

export async function GET(request:Request) {
  const poster = new URL(request.url).searchParams.get('poster') ?? '';
  const key = schoolClipKey(poster);
  if (!key || !await mayRead(poster)) return reject(404);
  const file = await db.storage.from(SCHOOL_VIDEO_BUCKET).download(key, {}, {cache:'no-store',signal:AbortSignal.timeout(12000)});
  if (file.error || !file.data || file.data.size > SHOT_VIDEO_MAX_BYTES || !await mayRead(poster)) return reject(404);
  return clipResponse(new Uint8Array(await file.data.arrayBuffer()), request.headers.get('range'));
}
