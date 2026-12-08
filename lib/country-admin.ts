import type {SchoolDetails} from './schools';
import { COUNTRY_CODES } from './places/countries';

/** Existing `profile` means verification requests; new grants never expand old rights. */
export const COUNTRY_ADMIN_AREAS = ['people', 'profile', 'company', 'location', 'market', 'job', 'project', 'news', 'community', 'report', 'support'] as const;
export const COUNTRY_ADMIN_RIGHTS = [...COUNTRY_ADMIN_AREAS, 'apps'] as const;
export type CountryAdminArea = typeof COUNTRY_ADMIN_AREAS[number];
export const COUNTRY_ADMIN_KINDS = ['account', 'person', 'verification', 'company', 'listing', 'project', 'project_draft', 'organization', 'entry', 'community', 'report', 'support'] as const;
export type CountryAdminKind = typeof COUNTRY_ADMIN_KINDS[number];
export type CountryAdminRight = { country: string; rights: { kind: typeof COUNTRY_ADMIN_RIGHTS[number]; canDecide: boolean }[] };
export type CountryAdminRow = {
  kind: CountryAdminKind; id: string; area: CountryAdminArea; title: string; country: string | null;
  status: string; pending: boolean; revision: string; createdAt: string | null; canDecide: boolean;
  assignment: { assignedTo: string | null; assignedName: string | null; state: string; revision: number } | null;
  support?: { subject: string; preview: string; createdAt: string | null; fromSupport: boolean | null; hasAttachments: boolean };
};
export type CountryAdminOverview = {
  admin: boolean; rights: CountryAdminRight[];
  counts: { country: string | null; area: CountryAdminArea; pending: number; total: number }[];
};
export const COUNTRY_ADMIN_HEADERS = {
  'Cache-Control': 'private, no-store, max-age=0', 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex, nofollow, noarchive',
};
const actions = ['contact', 'overview', 'list', 'accounts', 'detail', 'work', 'decide', 'assignCountry', 'supportMessages', 'supportReply'] as const;
export type CountryAdminCommand = {
  action: typeof actions[number]; accountId: string; country: string | null; area?: CountryAdminArea;
  kind?: CountryAdminKind; id?: string; page: number; search: string; filter: 'all' | 'pending' | 'reviewed' | 'unassigned';
  revision?: string; workRevision?: number; decision?: string; reason?: string; payload: Record<string, unknown>;
};
export function parseCountryAdminCommand(input: unknown): CountryAdminCommand | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const b = input as Record<string, unknown>;
  const str = (v: unknown, max: number) => typeof v === 'string' && v.length <= max && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(v);
  if (!actions.includes(b.action as CountryAdminCommand['action']) || !str(b.accountId, 160) || !b.accountId) return null;
  if (b.country != null && !(COUNTRY_CODES as readonly unknown[]).includes(b.country)) return null;
  if (b.area != null && !COUNTRY_ADMIN_AREAS.includes(b.area as CountryAdminArea)) return null;
  if (b.kind != null && !COUNTRY_ADMIN_KINDS.includes(b.kind as CountryAdminKind)) return null;
  if (b.id != null && (!str(b.id, 160) || !b.id)) return null;
  const page = b.page ?? 0, search = b.search ?? '', filter = b.filter ?? 'all';
  if (!Number.isSafeInteger(page) || Number(page) < 0 || Number(page) > 1000 || !str(search, 100) || !['all', 'pending', 'reviewed', 'unassigned'].includes(String(filter))) return null;
  if (!['overview','list','accounts'].includes(String(b.action)) && (!b.kind || !b.id)) return null;
  if (b.action === 'list' && !b.area) return null;
  for (const key of ['revision','decision','reason']) if (b[key] != null && !str(b[key], key === 'reason' ? 2000 : 100)) return null;
  if (b.workRevision != null && (!Number.isSafeInteger(b.workRevision) || Number(b.workRevision) < 0)) return null;
  const payload = b.payload ?? {};
  if (!payload || typeof payload !== 'object' || Array.isArray(payload) || JSON.stringify(payload).length > 30000) return null;
  return { action: b.action as CountryAdminCommand['action'], accountId: String(b.accountId), country: typeof b.country === 'string' ? b.country : null,
    area: b.area as CountryAdminArea | undefined, kind: b.kind as CountryAdminKind | undefined, id: b.id as string | undefined,
    page: Number(page), search: String(search).trim(), filter: filter as CountryAdminCommand['filter'], revision: b.revision as string | undefined,
    workRevision: b.workRevision as number | undefined, decision: b.decision as string | undefined, reason: b.reason as string | undefined,
    payload: payload as Record<string, unknown> };
}

export type CountryAdminDetail = {
  school?: SchoolDetails; schoolLogo?: string; item: CountryAdminRow; fields: {key:string;value:unknown}[]; images: {src:string}[];
  canDecide:boolean; actions:string[]; reviewHref:string|null; publicHref:string|null;
  work:{note:string;revision:number;state:string;assignedTo:string|null}|null;
  history:{action:string;reason:string;created_at:string;actor:string}[];
  projectFields:Record<string,unknown>|null;
  canAssign:boolean; canContact:boolean;
  subject?:{title:string;fields:{key:string;value:unknown}[]}|null;
};
export type CountryAdminAccount = {userId:string;name:string|null;email:string|null;country:string|null;needsSetup:boolean;profileStatus:string;areas:string[];createdAt:number};
