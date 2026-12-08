import {attachMessageFiles} from '@/lib/message-attachment-server';
import { NextRequest, NextResponse } from 'next/server';
import { clerkClient } from '@clerk/nextjs/server';
import { getTranslations } from 'next-intl/server';
import { requireStaff } from '@/lib/auth';
import { isConfiguredAdmin } from '@/lib/admin-policy';
import { parseServiceCommand, type ServiceProfile } from '@/lib/managed-services';
import { serviceTeamPhotos } from '@/lib/managed-services-server';
import { db } from '@/lib/db';
import { rateLimit } from '@/lib/rateLimit';
import { serviceReadRetry } from '@/lib/service-read-retry';
import { revalidatePath, revalidateTag } from 'next/cache';

const headers={'Cache-Control':'private, no-store, max-age=0'};
const reads=new Set(['overview','vendors','listings','cases','caseMessages','chat','directory','members','audit','searchListings']);
/** All reads and writes repeat current country membership checks inside the database transaction. */
export async function POST(request: NextRequest) {
  const account=await requireStaff();
  if (account instanceof NextResponse) {account.headers.set('Cache-Control',headers['Cache-Control']);return account;}
  const t=await getTranslations('ManagedServices');
  const fail=(key:string,status:number)=>NextResponse.json({error:t(key)},{status,headers});
  const origin=request.headers.get('origin');
  if (origin && origin!==request.nextUrl.origin) return fail('denied',403);
  const body=await request.json().catch(()=>null);
  if (body?.accountId!==account.userId) return fail('accountChanged',409);
  const command=parseServiceCommand(body);
  if (!command) return fail('invalid',400);
  const admin=isConfiguredAdmin(account.userId,process.env.ADMIN_USER_IDS);
  if (!(await rateLimit(`managed-service:${reads.has(command.action)?'read':'write'}:${account.userId}`,reads.has(command.action)?150:40,60)).allowed) return fail('rateLimit',429);
  if (['openScope','member','members','assign','unassign','searchListings'].includes(command.action) && !admin) return fail('denied',403);
  if (command.action==='directory') command.payload.mainAdmins=(process.env.ADMIN_USER_IDS??'').split(',').map(id=>id.trim()).filter(Boolean);
  if (command.action==='member' && command.payload.active===false && typeof command.payload.targetUserId==='string') {
    command.payload.userId=command.payload.targetUserId;
  } else if (command.action==='member') {
    const email=command.payload.email;
    if (typeof email!=='string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('invalid',400);
    try {
      const {data}=await (await clerkClient()).users.getUserList({emailAddress:[email.trim()],limit:2});
      const targets=data.filter(user=>!user.banned&&!user.locked&&user.emailAddresses.some(address=>address.emailAddress.toLowerCase()===email.trim().toLowerCase()&&address.verification?.status==='verified'));
      if (targets.length!==1) return fail('accountMissing',404);
      if (command.payload.targetUserId && command.payload.targetUserId!==targets[0].id) return fail('stale',409);
      command.payload.userId=targets[0].id;
    } catch {return fail('unavailable',503);}
  }
 try {
  const {data,error}=await serviceReadRetry(reads.has(command.action),()=>db.rpc('service_command',{p_actor:account.userId,p_admin:admin,p_action:command.action,p_scope:command.scope,p:command.payload}));
  if (error) return fail(error.code==='42501'?'denied':error.code==='PT409'||error.code==='23505'?'stale':error.code==='22023'||error.code==='23514'||error.code==='23502'||error.code==='22P02'?'invalid':'unavailable',error.code==='42501'?403:error.code==='PT409'||error.code==='23505'?409:['22023','23514','23502','22P02'].includes(error.code)?400:503);
  if (['assign','unassign','editListing'].includes(command.action)) {
    // The transaction is committed. A cache failure must not turn a successful save into a retry.
    try {revalidatePath('/locations');revalidatePath('/marketplace');revalidatePath('/props/[slug]','page');revalidatePath('/vehicles/[slug]','page');revalidatePath('/locations/[slug]','page');revalidateTag('listings',{expire:0});}
    catch {console.error('Managed service cache refresh failed');}
  }
  let result=data;
  if (command.action==='caseMessages') result=(await attachMessageFiles(data as {id:string}[])).map(m=>({...m,attachments:m.attachments.map(f=>({...f,url:`/api/managed-services/attachments/${f.id}`}))}));
  if (command.action==='directory') result=await serviceTeamPhotos(data as ServiceProfile[],account.userId);
  return NextResponse.json({data:result}, {headers});
 } catch { return fail('unavailable',503); }
}
