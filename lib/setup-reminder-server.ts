import "server-only";
import { randomUUID } from "node:crypto";
import { clerkClient } from "@clerk/nextjs/server";
import { getTranslations } from "next-intl/server";
import { db } from "@/lib/db";
import { reminderEligibility, setupReminderSchedulerEnabled, type ReminderAccount, type ReminderSettings } from "@/lib/setup-reminder-policy";
import { buildSetupReminderEmail, isSetupReminderEmail, sendSetupReminderEmail } from "@/lib/setup-reminder-email";
import { adminAccountName } from "@/lib/admin-account-status";
import { setupReminderTask } from "@/lib/setup-reminder-task";

function reminderName(user: ReminderAccount, profile: { display_name: string | null } | null) {
  return adminAccountName(user, profile) ?? [user.firstName, user.lastName].map(value => value?.trim()).filter(Boolean).join(" ");
}

/** Only the current history page's existing accounts; no draft/contact payload. */
export async function setupReminderNames(users: ReminderAccount[]) {
  if (!users.length) return new Map<string, string>();
  const result = await db.from("profiles").select("user_id,display_name").in("user_id", users.map(user => user.id));
  if (result.error) throw new Error("reminder_unavailable");
  const profiles = new Map((result.data ?? []).map(profile => [profile.user_id, profile]));
  return new Map(users.map(user => [user.id, reminderName(user, profiles.get(user.id) ?? null)]));
}

export async function reminderSettings(): Promise<ReminderSettings> {
  const { data, error } = await db.from("setup_reminder_settings").select("enabled,first_days,second_days,revision,cutoff_at,templates").eq("id",true).single();
  if (error || !data) throw new Error("reminder_unavailable");
  const t = await getTranslations({locale:"en",namespace:"SetupReminderMail"});
  return {...data,templates:{first:{subject:t("firstSubject"),body:t("firstBody")},second:{subject:t("secondSubject"),body:t("secondBody")},...data.templates}};
}

/** Existence checks avoid loading personal drafts, optional fields, or large offer collections. */
export async function currentReminder(user: ReminderAccount) {
  const [profile,company,offer] = await Promise.all([
    db.from("profiles").select("display_name,location,positions,role,profile_type,profile_types").eq("user_id",user.id).maybeSingle(),
    db.from("companies").select("id").eq("owner_user_id",user.id).eq("published",true).limit(1),
    db.from("listings").select("id").eq("user_id",user.id).neq("moderation_status","draft").limit(1),
  ]);
  if (profile.error || company.error || offer.error) throw new Error("reminder_unavailable");
  return {...reminderEligibility(user,{profile:profile.data,hasPublishedCompany:!!company.data?.length,hasSubmittedOffer:!!offer.data?.length}),
    name:reminderName(user,profile.data)};
}

async function rpc(name:string,args:Record<string,unknown>={}) {
  const response=await db.rpc(name,args);
  if(response.error) throw new Error("reminder_unavailable");
  return response.data;
}
async function observe(user:ReminderAccount,eligible:boolean) {
  return rpc("observe_setup_reminder",{p_user:user.id,p_registered:new Date(user.createdAt).toISOString(),p_eligible:eligible});
}

export async function previewSetupReminders(page:number) {
  const [settings,clerk]=await Promise.all([reminderSettings(),clerkClient()]);
  const {data:users,totalCount}=await clerk.users.getUserList({limit:20,offset:(page-1)*20,orderBy:"-created_at"});
  const ids=users.map(user=>user.id);
  const members=ids.length ? await db.from("setup_reminder_members").select("user_id,approved_at,opted_out_at").in("user_id",ids) : {data:[],error:null};
  if(members.error) throw new Error("reminder_unavailable");
  const states=new Map((members.data??[]).map(row=>[row.user_id,row]));
  // Limit parallel account queries, and preserve the Clerk order for a stable preview.
  const accounts=[];
  for(let start=0;start<users.length;start+=5) {
    accounts.push(...await Promise.all(users.slice(start,start+5).map(async user=>{
      const current=await currentReminder(user),state=states.get(user.id);
      return {userId:user.id,name:current.name,email:current.email,
        createdAt:user.createdAt,href:current.href,reason:state?.opted_out_at ? "opted_out" : current.reason,
        task:setupReminderTask(user,current.reason),
        enrolled:!!state?.approved_at || !!settings.cutoff_at && user.createdAt>=Date.parse(settings.cutoff_at),
        canEnroll:current.eligible && !state?.opted_out_at && !state?.approved_at && (!settings.cutoff_at || user.createdAt<Date.parse(settings.cutoff_at))};
    })));
  }
  return {settings,accounts,total:totalCount,page,pageSize:20,schedulerEnabled:setupReminderSchedulerEnabled()};
}

export async function runSetupReminderWorker() {
  const stats={status:"completed",scanned:0,sent:0,retry:0,skipped:0};
  if(!setupReminderSchedulerEnabled()) return {...stats,status:"disabled"};
  if(!process.env.RESEND_API_KEY) return {...stats,status:"not_configured"};
  const worker=randomUUID(),started=Date.now();
  const lease=await rpc("lease_setup_reminders",{p_worker:worker});
  if(!lease) return {...stats,status:"disabled_or_busy"};
  let offset=Number(lease.scan_offset)||0;
  try {
    const clerk=await clerkClient();
    const settings=await reminderSettings();
    if(!settings.enabled) return {...stats,status:"disabled"};
    // New accounts only; old accounts enter exclusively through the explicit admin preview.
    const batch=await clerk.users.getUserList({limit:50,offset,orderBy:"+created_at",createdAtAfter:Date.parse(lease.cutoff_at)});
    for(let start=0;start<batch.data.length;start+=5) {
      if(Date.now()-started>20000) break;
      const users=batch.data.slice(start,start+5);
      await Promise.all(users.map(async user=>{const state=await currentReminder(user);await observe(user,state.eligible);}));
      stats.scanned+=users.length;offset+=users.length;
    }
    if(offset>=batch.totalCount) offset=0;
    const candidates=await rpc("setup_reminder_candidates",{p_limit:5}) as {user_id:string;stage:number}[];
    for(const candidate of candidates) {
      if(Date.now()-started>40000) break;
      let claim: {id:string;claim_token:string;payload:unknown}|null=null;
      try {
        let user;
        try {user=await clerk.users.getUser(candidate.user_id);}
        catch(error) {
          if((error as {status?:number}).status===404) {
            const deletion=await db.from("setup_reminder_members").delete().eq("user_id",candidate.user_id);
            if(deletion.error) throw new Error("reminder_unavailable");
            stats.skipped++;continue;
          }
          throw error;
        }
        const current=await currentReminder(user);
        await observe(user,current.eligible);
        if(!current.eligible || !current.email || !current.href) {stats.skipped++;continue;}
        const [member,delivery]=await Promise.all([
          db.from("setup_reminder_members").select("unsubscribe_token,opted_out_at").eq("user_id",user.id).single(),
          db.from("setup_reminder_deliveries").select("payload").eq("user_id",user.id).eq("stage",candidate.stage).maybeSingle(),
        ]);
        if(member.error || delivery.error) throw new Error("reminder_unavailable");
        if(member.data.opted_out_at) {stats.skipped++;continue;}
        const payload=delivery.data?.payload ?? await buildSetupReminderEmail(current.email,current.href,member.data.unsubscribe_token,settings.templates[candidate.stage===1?"first":"second"]);
        claim=await rpc("claim_setup_reminder",{p_user:user.id,p_stage:candidate.stage,p_payload:payload,p_revision:settings.revision});
        if(!claim) {stats.skipped++;continue;}
        // Close obsolete frozen attempts under their claim. Merely suspending the
        // member would re-enable the same attempt on discovery and starve the queue.
        if(!isSetupReminderEmail(claim.payload) || claim.payload.to!==current.email || claim.payload.href!==current.href) {
          await rpc("finish_setup_reminder",{p_id:claim.id,p_token:claim.claim_token,p_status:"skipped",p_code:"state_changed"});stats.skipped++;continue;
        }
        // Last-minute state and opt-out check after obtaining the durable delivery claim.
        const finalUser=await clerk.users.getUser(user.id),finalState=await currentReminder(finalUser);
        const finalMember=await db.from("setup_reminder_members").select("opted_out_at").eq("user_id",user.id).single();
        const finalSettings=await reminderSettings();
        if(finalMember.error) throw new Error("reminder_unavailable");
        if(!finalSettings.enabled || finalSettings.revision!==settings.revision || finalMember.data.opted_out_at || !finalState.eligible || finalState.email!==claim.payload.to || finalState.href!==claim.payload.href) {
          await rpc("finish_setup_reminder",{p_id:claim.id,p_token:claim.claim_token,p_status:"skipped",p_code:"state_changed"});stats.skipped++;continue;
        }
        const messageId=await sendSetupReminderEmail(claim.payload,`setup-reminder/${claim.id}`);
        const finished=await rpc("finish_setup_reminder",{p_id:claim.id,p_token:claim.claim_token,p_status:"sent",p_provider:messageId});
        if(!finished) throw new Error("reminder_unavailable");
        stats.sent++;
      } catch {
        if(claim) await rpc("finish_setup_reminder",{p_id:claim.id,p_token:claim.claim_token,p_status:"retry",p_code:"delivery_unconfirmed"}).catch(()=>undefined);
        stats.retry++;
      }
    }
    return stats;
  } finally {await rpc("lease_setup_reminders",{p_worker:worker,p_offset:offset});}
}
