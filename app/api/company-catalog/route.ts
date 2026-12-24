import {servicePublicRoutes} from '@/lib/managed-services-server';
import {publicCatalogFacets, type CatalogFacetRow, catalogCategories, catalogOffers, catalogPage, matchesCatalogOffer, type CompanyOffer, type PublicCatalogItem} from '@/lib/public-company-catalog';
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

// The marketplace view also projects selected equipment. Reading the privacy view
// directly returns original listings only, so a selected product is never counted twice.
async function publicOffers(companyId:string, idsOnly:boolean) {
 const columns='id,type,title,category,image_url,price,price_currency:metadata->>price_currency,price_negotiable:metadata->price_negotiable,price_on_request:metadata->price_on_request,rental_type:metadata->>rental_type,marketplace:metadata->marketplace';
 const offers:CompanyOffer[]=[];
 for(let offset=0;;offset+=500){
  const {data,error}=await db.from('privacy_visible_listings').select(idsOnly?'id':columns)
   .eq('company_id',companyId).eq('published',true).in('type',['prop','vehicle']).order('id').range(offset,offset+499);
  if(error || !data)throw new Error('company_listings_unavailable');
  const rows=data as unknown as CompanyOffer[];
  const managed=new Set((await servicePublicRoutes(rows.map(row=>row.id))).map(route=>route.listing_id));
  offers.push(...rows.filter(row=>!managed.has(row.id)));
  if(rows.length<500)return offers;
 }
}

async function publishedFacets(companyId: string, offers: PublicCatalogItem[]) {
 const rows: CatalogFacetRow[] = [];
 for(let offset=0;;offset+=500){
  const {data,error}=await db.from('company_equipment').select('category,catalog_mode')
   .eq('company_id',companyId).eq('published',true).order('id').range(offset,offset+499);
  if(error||!data)throw new Error('company_facets_unavailable');
  rows.push(...data);
  if(data.length<500)break;
 }
 return publicCatalogFacets([...rows,...offers]);
}

export async function GET(req:NextRequest){
 const t=await getTranslations('CompanyCatalog');
 const p=req.nextUrl.searchParams,manage=p.get('scope')==='manage';
 let offers:PublicCatalogItem[]=[];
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
  const idsOnly=p.get('summary')==='1';
  const listings=await publicOffers(companyId,idsOnly).catch(()=>null);
  if(!listings)return response({error:t('unavailable')},503);
  if(idsOnly){
   const {data,error}=await db.rpc('company_catalog_summary',{p_company:companyId,p_private:false});
   const total=data?.total;
   if(error||!Number.isSafeInteger(total)||total<0)return response({error:t('unavailable')},503);
   return response({summary:{total:total+listings.length}});
  }
  offers=catalogOffers(listings);
 }
 const rawPage=Number(p.get('page')??0),page=Number.isSafeInteger(rawPage)&&rawPage>=0?Math.min(rawPage,208+Math.ceil(offers.length/24)):0;
 const q=(p.get('q')??'').slice(0,100).replace(/[(),%*\\]/g,' ').trim();
 const category=(p.get('category')??'').length<=120?p.get('category')??'':'';
 const mode=['rent','sale','service'].includes(p.get('mode')??'')?p.get('mode')!:'';
 const sort=['price-asc','price-desc'].includes(p.get('sort')??'')?p.get('sort')!:'name';
 const currency=p.get('currency')||'EUR';
 const itemId=manage?p.get('item'):null;
 if(itemId!==null&&!uuid(itemId))return response({error:t('invalid')},400);
 function equipment(columns:string) {
  let query=db.from('company_equipment').select(columns,{count:'exact'}).eq('company_id',companyId);
  if(!manage)query=query.eq('published',true);
  if(itemId)query=query.eq('id',itemId);
  if(q)query=query.or(`name.ilike.%${q}%,brand.ilike.%${q}%,model.ilike.%${q}%`);
  if(category)query=query.eq('category',category);
  if(mode)query=query.in('catalog_mode',mode==='service'?['service']:[mode,'both']);
  const status=p.get('status');
  if(manage&&(status==='published'||status==='draft'))query=query.eq('published',status==='published');
  if(sort!=='name')query=query.eq('currency',currency);
  return query;
 }
 const withFacets=!manage&&p.get('facets')==='1';
 const facets=withFacets?await publishedFacets(companyId,offers).catch(()=>null):null;
 if(withFacets&&!facets)return response({error:t('unavailable')},503);
 if(offers.length){
  const summary=facets?{data:{total:facets.total-offers.length,categories:facets.categories},error:null}:await db.rpc('company_catalog_summary',{p_company:companyId,p_private:false});
  if(summary.error||!Number.isSafeInteger(summary.data?.total)||!Array.isArray(summary.data?.categories))return response({error:t('unavailable')},503);
  const combined=offers.filter(row=>matchesCatalogOffer(row,{q,category,mode,sort,currency}));
  // Sort both sources before taking the page. For large mixed catalogs fetch only
  // sort keys, then hydrate at most 24 public equipment records from this company.
  const keysOnly=summary.data.total>24;
  if(summary.data.total>0){
   for(let offset=0;;offset+=500){
    const rows=await equipment(keysOnly?'id,name,price_day,catalog_sale_price':publicColumns).order('id').range(offset,offset+499);
    if(rows.error||!rows.data)return response({error:t('unavailable')},503);
    combined.push(...rows.data as unknown as PublicCatalogItem[]);
    if(rows.data.length<500)break;
   }
  }
  let data=catalogPage(combined,sort,mode,page);
  const ids=data.filter(row=>!row.listing).map(row=>row.id);
  if(keysOnly&&ids.length){
   const rows=await equipment(publicColumns).in('id',ids);
   if(rows.error||!rows.data)return response({error:t('unavailable')},503);
   const byId=new Map((rows.data as unknown as PublicCatalogItem[]).map(row=>[row.id,row]));
   data=data.flatMap(row=>row.listing?[row]:byId.get(row.id)??[]);
  }
  return response({data,count:combined.length,summary:facets??{total:summary.data.total+offers.length,hasServices:offers.some(item=>item.catalog_mode==='service'),categories:catalogCategories(summary.data.categories,offers)}});
 }
 let query=equipment(manage?'*':publicColumns);
 if(sort!=='name')query=query.order(mode==='sale'?'catalog_sale_price':'price_day',{ascending:sort==='price-asc',nullsFirst:false});
 query=query.order('name',{ascending:true}).order('id').range(page*24,page*24+23);
 const [rows,summary]=await Promise.all([query,facets?{data:facets,error:null}:db.rpc('company_catalog_summary',{p_company:companyId,p_private:manage})]);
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
