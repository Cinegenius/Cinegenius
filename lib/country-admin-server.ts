import 'server-only';
import {parseSchool, schoolImages} from '@/lib/schools';
import {db} from '@/lib/db';
import {reviewFields,reviewImages,reportReviewPath,type ReviewKind} from '@/lib/admin-review';
import {reviewRevision,ReviewError} from '@/lib/admin-review-server';
import {placeWriteFields} from '@/lib/places/catalog';
import {reviewProjectPatch} from '@/lib/project-review';
import {projectDraftMetadata} from '@/lib/project-drafts';
import {seriesFields} from '@/lib/project-series';
import type {CountryAdminCommand,CountryAdminDetail,CountryAdminKind} from './country-admin';
import {adminSupportParticipants} from './admin-support-participants';

export type CountryActor={userId:string;admin:boolean};
type Source={record:Record<string,unknown>;item:CountryAdminDetail['item'];work:Record<string,unknown>|null;canDecide:boolean};
export async function countryRpc(name:string,args:Record<string,unknown>){
 const {data,error}=await db.rpc(name,args);
 if(error)throw new ReviewError(error.code==='42501'?'forbidden':error.code==='PT409'?'stale':error.code==='22023'||error.code==='PT400'?'sourceMismatch':'loadError',error.code==='42501'?403:error.code==='PT409'?409:error.code==='22023'||error.code==='PT400'?400:503);
 return data;
}
export function actorArgs(actor:CountryActor){return {p_actor:actor.userId,p_admin:actor.admin};}
export async function countrySource(actor:CountryActor,kind:string,id:string,decide=false):Promise<Source>{
 return countryRpc('country_admin_source',{...actorArgs(actor),p_kind:kind,p_id:id,p_decide:decide});
}
const imageKinds:Partial<Record<CountryAdminKind,ReviewKind|'organization'|'organization_entry'>>={person:'profile',company:'company',listing:'listing',project:'project',project_draft:'project_draft',community:'community_post',organization:'organization',entry:'organization_entry'};
export function countryImages(kind:CountryAdminKind,record:Record<string,unknown>){
 const mediaKind=imageKinds[kind];
 const images=mediaKind==='organization'?[record.logo_url,...(parseSchool(record.school_details) ? schoolImages(parseSchool(record.school_details)!) : [])]:mediaKind==='organization_entry'?[record.image_url,...(Array.isArray(record.image_gallery)?record.image_gallery:[])]:mediaKind?reviewImages(mediaKind,record):[];
 return {kind:mediaKind,images:images.filter((v):v is string=>typeof v==='string'&&Boolean(v))};
}
export async function countryDetail(actor:CountryActor,kind:CountryAdminKind,id:string):Promise<CountryAdminDetail>{
 const src=await countrySource(actor,kind,id),r=src.record;
 let title=src.item.title;
 if(kind==='support'){
  const userId=String(r.support_user_id??'');
  const profile=await db.from('profiles').select('user_id,display_name,slug,avatar_url').eq('user_id',userId).maybeSingle();
  if(profile.error)throw new ReviewError('loadError',503);
  const names=await adminSupportParticipants([userId],profile.data?[profile.data]:[]);
  title=names.get(userId)?.display_name?.trim()??'';
 }
 const reviewKind=imageKinds[kind];
 const customKeys=kind==='organization'?['name','description','city','region','website_url','public_contact_email','moderation_reason']
  :kind==='entry'?['title','summary','description','city','venue','starts_at','ends_at','external_url','registration_url','organization_id','moderation_reason']
  :kind==='report'?['reason','details','target_type','target_id']
  :kind==='support'?['support_target_label']:[];
 const fields=reviewKind&&reviewKind!=='organization'&&reviewKind!=='organization_entry'?reviewFields(reviewKind,r).filter(f=>f.key!=='details'):customKeys.map(key=>({key,value:r[key]})).filter(f=>f.value!=null&&f.value!=='');
 // Country changes do not reveal previous teams' private explanations.
 let historyQuery=db.from('country_admin_events').select('action,reason,created_at,actor').eq('kind',kind).eq('source_id',id);
 if(!actor.admin)historyQuery=historyQuery.eq('country',src.item.country!);
 const scopedHistory=await historyQuery.order('created_at',{ascending:false}).limit(30);
 if(scopedHistory.error)throw new ReviewError('loadError',503);
 const actions=kind==='project_draft'?['edit',...(src.item.status==='pending'?['approve']:[]),'changes_requested','delete']:kind==='project'?['edit','delete']
  :['organization','entry'].includes(kind)?['approved','changes_requested','rejected','hidden',...(kind==='entry'&&['approved','ended'].includes(src.item.status)?['ended']:[])]
  :kind==='report'?['reviewed','resolved','dismissed']:kind==='community'&&src.item.status==='published'?['hide']:[];
 const project=kind==='project_draft'?(r.draft_data??{}) as Record<string,unknown>:r;
 const projectFields=['project','project_draft'].includes(kind)?Object.fromEntries(['title','type','year','description','director','alt_title','production_company','series_parent_id','season_number','episode_number','episode_title'].map(k=>[k,project[k]??(['year','series_parent_id','season_number','episode_number'].includes(k)?null:'')])):null;
 if(kind==='entry'&&typeof r.organization_id==='string'){
  const parent=await db.from('organizations').select('name').eq('id',r.organization_id).maybeSingle();
  if(parent.error)throw new ReviewError('loadError',503);
  const organization=fields.find(field=>field.key==='organization_id');if(organization&&parent.data?.name)organization.value=parent.data.name;
 }
 const subject=kind==='report'?await countryRpc('country_admin_report_context',{...actorArgs(actor),p_id:id}):undefined;
 const current=await countrySource(actor,kind,id);if(current.item.revision!==src.item.revision)throw new ReviewError('stale',409);
 const school=kind==='organization'?parseSchool(r.school_details):null;
 const media=countryImages(kind,r).images;
 const mediaUrl=(url:string)=>`/api/managed-services/admin/media?kind=${kind}&id=${encodeURIComponent(id)}&index=${media.indexOf(url)}&ref=${reviewRevision(url)}`;
 const projectedSchool=school?{...school,cover:school.cover?mediaUrl(school.cover):'',images:school.images.map(mediaUrl)}:undefined;
 return {...(projectedSchool?{school:projectedSchool,...(typeof r.logo_url==='string'&&media.includes(r.logo_url)?{schoolLogo:mediaUrl(r.logo_url)}:{})}:{}),item:{...src.item,title,canDecide:src.canDecide},fields,subject,images:countryImages(kind,r).images.map((image,index)=>({src:`/api/managed-services/admin/media?kind=${kind}&id=${encodeURIComponent(id)}&index=${index}&ref=${reviewRevision(image)}`})),
  canDecide:src.canDecide,actions:src.canDecide?actions:[],reviewHref:kind==='report'&&actor.admin?reportReviewPath(String(r.target_type),String(r.target_id)):['company','listing','verification'].includes(kind)?`/services/review/${kind==='verification'?'profile':kind}/${encodeURIComponent(id)}`:null,
  publicHref:kind==='person'?`/profile/${encodeURIComponent(String(r.slug||id))}`:kind==='project'?`/projects/${encodeURIComponent(id)}`:null,
  work:src.work?{note:String(src.work.note??''),revision:Number(src.work.revision),state:src.work.source_revision===src.item.revision?String(src.work.state):'open',assignedTo:typeof src.work.assigned_to==='string'?src.work.assigned_to:null}:null,
  history:scopedHistory.data??[],projectFields,canContact:['person','company','listing'].includes(kind)&&Boolean(await countryRpc('service_review_access',{...actorArgs(actor),p_country:src.item.country,p_kind:'support',p_decide:true})),canAssign:actor.admin&&['project_draft','community','support','report'].includes(kind)&&(!src.item.country||kind==='support'||kind==='community'&&!r.place_country_code)};
}
export async function countryDecision(actor:CountryActor,b:CountryAdminCommand){
 const src=await countrySource(actor,b.kind!,b.id!,true);
 if(src.item.revision!==b.revision)throw new ReviewError('stale',409);
 let patch:Record<string,unknown>={},fields:Record<string,unknown>={},metadata:Record<string,unknown>={};
 if(b.decision==='edit'){
  const parsed=reviewProjectPatch(b.payload.fields);if(!parsed)throw new ReviewError('sourceMismatch',400);patch=parsed;
  // Existing project edits in this view preserve grouping and production credits.
  if(b.kind==='project')for(const key of ['series_parent_id','season_number','episode_number','episode_title'])delete patch[key];
 }
 if(b.kind==='project_draft'&&b.decision==='approve'){
  const d=src.record.draft_data as Record<string,unknown>;
  const series=seriesFields(d);if(!series)throw new ReviewError('sourceMismatch',400);
  let parentRevision:string|null=null;
  if(series.series_parent_id){const parent=await countrySource(actor,'project',series.series_parent_id);parentRevision=String(parent.record.updated_at);}
  fields={...placeWriteFields(typeof d.location==='string'&&d.location.trim()?d.location:typeof d.country==='string'?d.country:'',d.selected_place_city_id),series_parent_revision:parentRevision,title:d.title,type:d.type,year:d.year===''||d.year==null?null:Number(d.year),description:d.description||null,director:d.director||null,poster_url:d.poster_url||null,images:Array.isArray(d.images)?d.images:[]};
  metadata=projectDraftMetadata(d,b.id!);
 }
 const result=await countryRpc('country_admin_decide',{...actorArgs(actor),p_kind:b.kind,p_id:b.id,p_revision:b.revision??null,p_action:b.decision??null,p_reason:b.reason??'',p_confirmed:b.payload.confirmed===true,p_patch:patch,p_fields:fields,p_metadata:metadata});
 if(result?.saved!==true)throw new ReviewError('loadError',503);
 return {saved:true,...(typeof result.projectId==='string'&&/^[a-f0-9-]{36}$/i.test(result.projectId)?{projectId:result.projectId}:{})};
}
