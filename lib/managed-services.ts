import { COUNTRY_CODES } from './places/countries';

export const SERVICE_KEYS = ['location', 'market'] as const;
export type ServiceKey = typeof SERVICE_KEYS[number];
export const CASE_STATES = ['new', 'provider', 'offer', 'completed', 'cancelled'] as const;
export type CaseState = typeof CASE_STATES[number];
export type ServiceScope = { id: string; service: ServiceKey; country: string };
export type ServiceContact = { name: string; role: string; email: string; phone: string; language: string };
export type ServiceVendor = { id: string; scope_id: string; name: string; contacts: ServiceContact[]; links?: Array<{label:string;url:string}>; notes: string; mandate: string; revision: number };
export type ServiceListing = { id: string; title: string; type: string; city: string; description: string; published: boolean; content_revision: number; vendor_id: string; scope_id: string };
export type ServiceCase = { id: string; listing_id: string | null; title: string; status: CaseState; assigned_to: string | null; assigned_name?: string | null; notes: string; revision: number; updated_at: string };
export type ServiceMember = { user_id: string; active: boolean; display_name: string | null };
export type ServiceProfile = { user_id: string; display_name: string; role: string; languages: string; use_photo: boolean; avatar?: string | null; scopes?: ServiceScope[]; review_countries?: string[]; main_admin?: boolean };
export type ServiceChatMessage = { id: string; sender_id: string; content: string; created_at: string; display_name?: string; fromService?: boolean; attachments?: Array<{id:string;url:string;name:string}> };
export const serviceUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export const serviceName = (key: ServiceKey) => key === 'location' ? 'CineGenius Location Service' : 'CineGenius Marktservice';
const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v);
const actions = ['overview','vendors','listings','cases','caseMessages','chat','directory','members','audit','openScope','member','vendor','assign','unassign','editListing','case','reply','postChat','profile','searchListings'] as const;
export type ServiceAction = typeof actions[number];
/** Only this small command vocabulary reaches the private RPC. No arbitrary table or column selection. */
export function parseServiceCommand(input: unknown): { action: ServiceAction; scope: string | null; payload: Record<string, unknown> } | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const b = { ...input } as Record<string, unknown>;
  if (!b.payload || typeof b.payload !== 'object' || Array.isArray(b.payload)) return null;
  const p = { ...b.payload } as Record<string, unknown>;
  if (!actions.includes(b.action as ServiceAction) || b.scope != null && !serviceUuid(b.scope) || !p || typeof p !== 'object' || Array.isArray(p)) return null;
  if (JSON.stringify(p).length > 18000) return null;
  for (const field of ['id','vendorId','listingId','key','expectedScope','expectedVendor']) if (p[field] != null && !serviceUuid(p[field])) return null;
  for (const field of ['revision','page']) if (p[field] !== undefined && (!Number.isSafeInteger(p[field]) || Number(p[field]) < 0 || Number(p[field]) > 100000)) return null;
  if (p.page !== undefined && Number(p.page) > 1000) return null;
  if (p.channel !== undefined && !['international','admins','team'].includes(String(p.channel))) return null;
  if (p.content !== undefined && (!str(p.content,5000) || !String(p.content).trim())) return null;
  if (p.name !== undefined && (!str(p.name,160) || !String(p.name).trim())) return null;
  for (const [key,max] of [['notes',5000],['mandate',2000],['role',100],['languages',150],['q',100],['title',200],['description',5000],['email',254]] as const) if (p[key] !== undefined && !str(p[key],max)) return null;
  if (p.status !== undefined && !CASE_STATES.includes(p.status as CaseState)) return null;
  if (p.service !== undefined && !SERVICE_KEYS.includes(p.service as ServiceKey)) return null;
  if (p.country !== undefined && !(COUNTRY_CODES as readonly unknown[]).includes(p.country)) return null;
  for (const key of ['active','usePhoto','take','confirmed','own']) if (p[key] !== undefined && typeof p[key] !== 'boolean') return null;
  if (p.targetUserId !== undefined && (!str(p.targetUserId,160) || !String(p.targetUserId).trim())) return null;
  if(p.links!==undefined&&!privateServiceLinks(p.links))return null;
  if (p.contacts !== undefined) {
    if (!Array.isArray(p.contacts) || p.contacts.length > 20) return null;
    for (const contact of p.contacts) {
      if (!contact || typeof contact !== 'object' || Array.isArray(contact) || Object.keys(contact).some(k=>!['name','role','email','phone','language'].includes(k))) return null;
      for (const key of ['name','role','email','phone','language']) if (!str(contact[key],key==='email'?254:160)) return null;
      if (!contact.name.trim() || contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return null;
    }
  }
  // A member target is resolved by the server from an existing verified account.
  delete p.userId;
  delete p.mainAdmins;
  if (b.action === 'profile' && (!str(p.name,100) || !String(p.name).trim())) return null;
  if (b.action === 'member' && typeof p.active !== 'boolean') return null;
  if (['assign','unassign','editListing'].includes(String(b.action)) && !serviceUuid(p.listingId)) return null;
  if (b.action === 'assign' && !serviceUuid(p.vendorId)) return null;
  if (['caseMessages','reply'].includes(String(b.action)) && !serviceUuid(p.id)) return null;
  if (b.action === 'editListing' && (!str(p.title,200) || !String(p.title).trim() || !str(p.description,5000) || !Number.isSafeInteger(p.revision))) return null;
  if (b.action === 'case' && (!CASE_STATES.includes(p.status as CaseState) || !str(p.notes,5000))) return null;
  if (b.action === 'vendor' && (!p.name || !Array.isArray(p.contacts))) return null;
  if (b.action === "openScope" && (!p.country || !p.service)) return null;
  if (["postChat","reply"].includes(String(b.action)) && (!serviceUuid(p.key) || !p.content)) return null;
  if (["vendor","case"].includes(String(b.action)) && (!serviceUuid(p.id) || !Number.isSafeInteger(p.revision))) return null;
  if (["chat","postChat"].includes(String(b.action)) && p.channel !== "team") b.scope = null;
  return { action: b.action as ServiceAction, scope: typeof b.scope === 'string' ? b.scope : null, payload: p };
}

export function privateServiceLinks(value:unknown):value is Array<{label:string;url:string}>{
 if(!Array.isArray(value)||value.length>20)return false;
 return value.every(link=>{
  if(!link||typeof link!=='object'||Object.keys(link).some(k=>!['label','url'].includes(k))||!str(link.label,160)||!link.label.trim()||!str(link.url,2000))return false;
  try{const url=new URL(link.url);return url.protocol==='https:'&&!!url.hostname&&!url.username&&!url.password;}catch{return false;}
 });
}
