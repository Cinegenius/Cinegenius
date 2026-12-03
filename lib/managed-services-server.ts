import 'server-only';
import { db } from '@/lib/db';
import { getListingProvider, type ListingProvider } from '@/lib/listing-provider';
import { serviceName, type ServiceKey, type ServiceProfile } from '@/lib/managed-services';
import { profileAccessFor } from '@/lib/profile-privacy-server';
import { SUPPORT_NAME, SUPPORT_ACTOR_ID } from '@/lib/support-identity';

type Route = { listing_id: string; scope_id: string; service: ServiceKey; country: string };
const notInstalled = (code: string | undefined) => ['PGRST202','42883'].includes(code ?? '');
export async function servicePublicRoutes(ids: string[]): Promise<Route[]> {
  if (!ids.length) return [];
  const { data, error } = await db.rpc('service_public_routes',{p_ids:[...new Set(ids)]});
  // A release may precede activation. Unexpected failures must never reveal a fallback private contact.
  if (error) { if (notInstalled(error.code)) return []; throw new Error('Service routing unavailable'); }
  return data ?? [];
}
export async function getServiceListingProvider(row: {id:string;user_id:string|null;company_id:string|null;responsible_person?:unknown}, viewer: string|null): Promise<ListingProvider> {
  const route = (await servicePublicRoutes([row.id]))[0];
  if (!route) return getListingProvider(row.user_id,row.company_id,viewer,row.responsible_person);
  return {kind:'person',name:serviceName(route.service),imageUrl:'/icon.svg',href:null,contactUserId:SUPPORT_ACTOR_ID,responsible:null,
    service:{id:route.scope_id,key:route.service,country:route.country}};
}
export async function serviceConversationNames(ids: string[]): Promise<Map<string,string>> {
  if (!ids.length) return new Map();
  const {data,error} = await db.rpc('service_conversation_labels',{p_ids:[...new Set(ids)]});
  if (error) { if (notInstalled(error.code)) return new Map(); throw new Error('Service labels unavailable'); }
  return new Map((data ?? []).map((row:{id:string;service:ServiceKey})=>[row.id,serviceName(row.service)]));
}
export async function serviceConversationName(id: string) { return (await serviceConversationNames([id])).get(id) ?? SUPPORT_NAME; }
export async function serviceTeamPhotos(rows: ServiceProfile[], viewer: string) {
  const ids=rows.filter(row=>row.use_photo).map(row=>row.user_id);
  if (!ids.length) return rows;
  const access=await profileAccessFor(ids,viewer);
  const {data}=await db.from('profiles').select('user_id,avatar_url').in('user_id',ids);
  const photos=new Map((data??[]).map(row=>[row.user_id,row.avatar_url]));
  return rows.map(row=>({...row,avatar:row.use_photo && access.get(row.user_id)?.profile ? photos.get(row.user_id)??null : null}));
}
