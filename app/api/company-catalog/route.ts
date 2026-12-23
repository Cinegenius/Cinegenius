import {validateProfileLinks} from '@/lib/profile-links';
import {NextRequest,NextResponse} from 'next/server';
import {getTranslations} from 'next-intl/server';
import {revalidatePath} from 'next/cache';
import {requireAuth} from '@/lib/auth';
import {db} from '@/lib/db';
import {hasCompanyCapability} from '@/lib/company-access';
import {rateLimit} from '@/lib/rateLimit';
import {canPersistCompanyImages} from '@/lib/company-media';
import {catalogRowCsv,catalogTemplate,COMPANY_CATALOG_FILE_BYTES,parseCatalogCsv} from '@/lib/company-catalog';

const headers={'Cache-Control':'private, no-store'};
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const publicColumns='profile_links,id,name,category,brand,model,description,images,currency,price_day,price_week,price_on_request,catalog_mode,catalog_sale_price,catalog_rent_unit,quantity,available,condition';
function response(data:unknown,status=200){return NextResponse.json(data,{status,headers});}

export async function GET(req:NextRequest){
 const t=await getTranslations('CompanyCatalog');
 const p=req.nextUrl.searchParams,manage=p.get('scope')==='manage';
 let companyId=p.get('company')??'';
 if(manage){
  const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
  if(!uuid(companyId)||!await hasCompanyCapability(companyId,auth.userId,'read'))return response({error:t('unavailable')},403);
  if(p.get('template')==='1')return new NextResponse(catalogTemplate(),{headers:{...headers,'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="cinegenius-catalog.csv"'}});
 }else{
  const slug=p.get('slug')??'';if(!slug||slug.length>200)return response({error:t('unavailable')},400);
  const company=await db.from('companies').select('id').eq('slug',slug).eq('published',true).maybeSingle();
  if(company.error)return response({error:t('unavailable')},503);
  if(!company.data)return response({error:t('unavailable')},404);
  companyId=company.data.id;
  if(p.get('summary')==='1'){
   const {data,error}=await db.rpc('company_catalog_summary',{p_company:companyId,p_private:false});
   const total=data?.total;
   if(error||!Number.isSafeInteger(total)||total<0)return response({error:t('unavailable')},503);
   return response({summary:{total}});
  }
 }
 const rawPage=Number(p.get('page')??0),page=Number.isSafeInteger(rawPage)&&rawPage>=0?Math.min(rawPage,208):0;
 let query=db.from('company_equipment').select(manage?'*':publicColumns,{count:'exact'}).eq('company_id',companyId);
 if(!manage)query=query.eq('published',true);
 // Recover an ambiguous create response by immutable id, within this editor's company only.
 if(manage&&p.has('item')){
  const id=p.get('item');
  if(!uuid(id))return response({error:t('invalid')},400);
  query=query.eq('id',id);
 }
 const q=(p.get('q')??'').slice(0,100).replace(/[(),%*\\]/g,' ').trim();
 if(q)query=query.or(`name.ilike.%${q}%,brand.ilike.%${q}%,model.ilike.%${q}%`);
 const category=p.get('category');if(category&&category.length<=120)query=query.eq('category',category);
 const mode=p.get('mode');if(mode==='rent'||mode==='sale')query=query.in('catalog_mode',[mode,'both']);
 const status=p.get('status');if(manage&&status==='published')query=query.eq('published',true);else if(manage&&status==='draft')query=query.eq('published',false);
 const sort=p.get('sort'),currency=p.get('currency');
 if(sort==='price-asc'||sort==='price-desc'){
  if(currency)query=query.eq('currency',currency);
  // No currency conversion or misleading cross-currency ranking.
  else query=query.eq('currency','EUR');
  query=query.order(mode==='sale'?'catalog_sale_price':'price_day',{ascending:sort==='price-asc',nullsFirst:false});
 }
 query=query.order('name',{ascending:true}).order('id').range(page*24,page*24+23);
 const [rows,summary]=await Promise.all([query,db.rpc('company_catalog_summary',{p_company:companyId,p_private:manage})]);
 if(rows.error||summary.error)return response({error:t('unavailable')},503);
 return response({data:rows.data??[],count:rows.count??0,summary:summary.data});
}

async function boundedBody(req:NextRequest){
 const reader=req.body?.getReader();if(!reader)throw new Error('body');
 const decoder=new TextDecoder('utf-8',{fatal:true});let length=0,text='';
 try{while(true){const part=await reader.read();if(part.done)break;length+=part.value.length;if(length>COMPANY_CATALOG_FILE_BYTES*2+8192){await reader.cancel();throw new Error('size');}text+=decoder.decode(part.value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}finally{reader.releaseLock();}
}
export async function POST(req:NextRequest){
 const auth=await requireAuth();if(auth instanceof NextResponse)return auth;
 const t=await getTranslations('CompanyCatalog');
 let body;try{body=await boundedBody(req);}catch{return response({error:t('invalid')},400);}
 if(!body||body.account!==auth.userId||!uuid(body.company_id)||!await hasCompanyCapability(body.company_id,auth.userId,'edit_offers'))return response({error:t('unavailable')},403);
 if(!(await rateLimit(`company-catalog:${auth.userId}`,40,60)).allowed)return response({error:t('retry')},429);
 let result;
 if(body.action==='save'){
  if(!uuid(body.id)||!body.values||typeof body.values!=='object'||body.revision!==null&&(!Number.isSafeInteger(body.revision)||body.revision<1))return response({error:t('invalid')},400);
  const current=await db.from('company_equipment').select('company_id,category,catalog_reference,images').eq('id',body.id).maybeSingle();
  if(current.error)return response({error:t('unavailable')},503);
  if(current.data&&current.data.company_id!==body.company_id)return response({error:t('unavailable')},403);
  const v=body.values;
  const externalLinks=v.profileLinks===undefined?undefined:validateProfileLinks(v.profileLinks);
  if(externalLinks&&!externalLinks.valid)return response({error:(await getTranslations("ProfileLinks"))("invalid")},422);
  const parsed=parseCatalogCsv(catalogRowCsv([current.data?.catalog_reference??v.reference??body.id,v.name,v.category,v.mode,v.currency,v.rent_price,v.sale_price,v.unit,v.quantity,v.brand,v.model,v.description]),current.data?.category);
  if(parsed.issues.length)return response({error:t('invalid'),issues:parsed.issues},422);
  if(!canPersistCompanyImages(v.images,current.data?.images??[],auth.userId,process.env.NEXT_PUBLIC_SUPABASE_URL??''))return response({error:t('invalid')},422);
  result=await db.rpc('company_catalog_save',{p_company:body.company_id,p_actor:auth.userId,p_id:body.id,p_revision:body.revision,p_values:{...parsed.rows[0],...(externalLinks&&{profile_links:externalLinks.links})},p_images:v.images});
 }else if(body.action==='hide'){
  if(!uuid(body.id)||!Number.isSafeInteger(body.revision)||body.revision<1)return response({error:t('invalid')},400);
  result=await db.rpc('company_catalog_hide',{p_company:body.company_id,p_actor:auth.userId,p_id:body.id,p_revision:body.revision});
 }else if(body.action==='select'){
  if(!uuid(body.id)||typeof body.selected!=='boolean')return response({error:t('invalid')},400);
  result=await db.rpc('company_catalog_select',{p_company:body.company_id,p_actor:auth.userId,p_item:body.id,p_selected:body.selected});
 }else if(body.action==='preview'||body.action==='import'){
  const defaults=body.defaults&&typeof body.defaults==='object'&&!Array.isArray(body.defaults)?body.defaults:{};
  const parsed=parseCatalogCsv(body.csv,undefined,defaults);if(parsed.issues.length)return response({error:t('invalid'),issues:parsed.issues,ignored:parsed.ignored},422);
  if(parsed.ignored.length&&body.action==='import'&&body.acceptIgnored!==true)return response({error:t('ignoredConfirm')},422);
  if(body.action==='import'&&(typeof body.revision!=='string'||!/^[0-9a-f]{32}$/.test(body.revision)))return response({error:t('previewFirst')},409);
  result=await db.rpc('company_catalog_import',{p_company:body.company_id,p_actor:auth.userId,p_rows:parsed.rows,p_expected:body.revision??null,p_apply:body.action==='import'});
  if(!result.error){
   const receipt=result.data;
   const counts=[receipt?.created,receipt?.updated,receipt?.unchanged];
   if(receipt?.applied!==(body.action==='import')||typeof receipt.revision!=='string'||!/^[0-9a-f]{32}$/.test(receipt.revision)
    ||!counts.every(n=>Number.isSafeInteger(n)&&n>=0)||counts.reduce((sum,n)=>sum+n,0)!==parsed.rows.length){
    return response({error:t('unavailable')},503);
   }
   if(body.action==='import')invalidateCatalog();
   return response({...result.data,ignored:parsed.ignored,sample:parsed.rows.slice(0,5)});
  }
 }else return response({error:t('invalid')},400);
 if(result.error){
  const known=['catalog_marketplace_limit','catalog_publish_limit','catalog_storage_limit','catalog_stale','catalog_busy'];
  const code=known.includes(result.error.message)?result.error.message:result.error.code==='23505'?'duplicateReference':'unavailable';
  return response({error:t(code)},result.error.code==='42501'?403:known.includes(code)||code==='duplicateReference'?409:503);
 }
 invalidateCatalog();
 return response(result.data);
}

function invalidateCatalog(){try{revalidatePath('/props');revalidatePath('/companies','layout');}catch{/* A confirmed write stays acknowledged even if cache invalidation is unavailable. */}}
