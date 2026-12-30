import { parseFocusFacts, focusCalendarDate } from "./focus-facts";
import { parseFocusReferences, focusContentFits } from "./focus-references";
import {
  FOCUS_SCREENPLAY_AUDIENCES, FOCUS_KINDS, FOCUS_PAY, FOCUS_PHASES, FOCUS_STATUSES, focusQuestions, focusPrimary, focusHasProject,
  type FocusCommand, type FocusContent, type FocusPublic,
} from "./focus";
import { parseFocusUpload } from "./focus-media";
import { focusCampaign, focusPayPal } from "./focus-links";
import { ROLE_BY_ID } from "./filmRoles";
import { vimeoShowreel } from "./profile-reels";
import { protectedMediaKey, protectedMediaUrl } from "./protected-media";

export const FOCUS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const PROJECT_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const details = { city:120, country:120, language:120, genre:120, credits:500, purpose:300 };
const funding = ["goal","raised","purpose","until","paypal","campaign"];
const fields = new Set(["kind","title","intro","body","image","photos","screenplay","screenplayAudience","clip","vimeo","phase","need","pay",
  ...funding,...Object.keys(details),"year","minutes","references","kinds","answers","needs","facts","sections","application","videoFirst","expertise","availableFor"]);
const commands = new Set(["accountId","id","revision","status","projectId","content","rights","publicationConsent","message","scheduledAt","highlight"]);

function object(value: unknown): value is Record<string,unknown> {
  return !!value && typeof value==="object" && !Array.isArray(value);
}
function member<T extends string>(value: unknown, list: readonly T[]): value is T {
  return typeof value==="string" && list.includes(value as T);
}
function text(value: unknown, max: number) {
  return typeof value==="string" && value.length<=max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)
    ? value.trim() : null;
}
function integer(value: unknown, min: number, max: number): value is number {
  return typeof value==="number" && Number.isSafeInteger(value) && value>=min && value<=max;
}
export function canonicalFocusImage(value: unknown): value is string {
  if (typeof value!=="string") return false;
  if (value.startsWith("/api/media/focus/")) return parseFocusUpload(value)?.mime==="image/webp";
  const key = protectedMediaKey(value);
  return !!key && protectedMediaUrl(key)===value;
}

/** Nonpublic Vimeo links have a path token or an h= parameter. Never publish either. */
export function publicFocusVideo(value: unknown) {
  const reel = vimeoShowreel(value);
  return reel && /^https:\/\/vimeo\.com\/[1-9]\d{0,14}$/.test(reel.href) ? reel.href : null;
}

/** One field allowlist in both directions. Never spread submitted JSON into a published entry. */
export function parseFocusContent(input: unknown): FocusContent | null {
  if (!object(input) || Object.keys(input).some(k => !fields.has(k)) || !member(input.kind,FOCUS_KINDS)) return null;
  const title=text(input.title,120), intro=text(input.intro,320), body=text(input.body??"",3000);
  const kinds=input.kinds ?? [input.kind];
  if (input.kinds===null || !Array.isArray(kinds) || kinds.length>FOCUS_KINDS.length ||
      !kinds.every(kind=>member(kind,FOCUS_KINDS)) || new Set(kinds).size!==kinds.length ||
      focusPrimary(kinds)!==input.kind) return null;
  if (!title || !intro || body===null || (!body && kinds.some(kind=>kind!=="idea" && kind!=="script"))) return null;
  const content: FocusContent = {kind:input.kind,title,intro,body};
  if (kinds.length>1) content.kinds=kinds;
  if (!focusHasProject(kinds) && funding.some(key => input[key]!==undefined)) return null;
  if (input.videoFirst!==undefined) {
    if (input.videoFirst!==true) return null;
    content.videoFirst=true;
  }
  if (input.application!==undefined) {
    if (input.application!==true) return null;
    content.application=true;
  }
  for (const key of ["expertise","availableFor"] as const) {
    if (input[key]===undefined) continue;
    const value=text(input[key],700);
    if (!content.application || !value) return null;
    content[key]=value;
  }
  if (input.sections!==undefined) {
    if (!object(input.sections)) return null;
    const sections: NonNullable<FocusContent["sections"]>={};
    for (const [key,section] of Object.entries(input.sections)) {
      if (!member(key,FOCUS_KINDS) || !kinds.includes(key) || key==="self") return null;
      const value=text(section,1500);
      if (value===null) return null;
      if (value) sections[key]=value;
    }
    if (Object.keys(sections).length) content.sections=sections;
  }
  if (input.answers!==undefined) {
    if (!object(input.answers)) return null;
    const questions=focusQuestions(kinds);
    const answers: NonNullable<FocusContent["answers"]>={};
    for (const [key,answer] of Object.entries(input.answers)) {
      if (!member(key,questions)) return null;
      const value=text(answer,700);
      if (value===null) return null;
      if (value) answers[key]=value;
    }
    if (Object.keys(answers).length) content.answers=answers;
  }
  if (input.facts!==undefined) {
    const facts=parseFocusFacts(input.facts);
    if (!facts) return null;
    if (facts.length) content.facts=facts;
  }
  for (const key of Object.keys(details) as (keyof typeof details)[]) {
    if (input[key]===undefined) continue;
    const value = text(input[key],details[key]);
    if (value===null) return null;
    if (value) content[key]=value;
  }
  for (const [key,min,max] of [["year",1888,2100],["minutes",1,1440],["goal",1,1_000_000_000],["raised",0,1_000_000_000]] as const) {
    if (input[key]===undefined) continue;
    if (!integer(input[key],min,max)) return null;
    content[key]=input[key];
  }
  if (content.raised!==undefined && (!content.goal || content.raised>content.goal)) return null;
  if (input.until!==undefined) {
    if (typeof input.until!=="string" || !focusCalendarDate(input.until)) return null;
    content.until=input.until;
  }
  if (input.phase!==undefined) {
    if (!member(input.phase,FOCUS_PHASES)) return null;
    content.phase=input.phase;
  }
  if (input.need!==undefined || input.pay!==undefined) {
    if (typeof input.need!=="string" || !Object.hasOwn(ROLE_BY_ID,input.need) || !member(input.pay,FOCUS_PAY)) return null;
    content.need=input.need;
    content.pay=input.pay;
  }
  if (input.needs!==undefined) {
    if (!Array.isArray(input.needs) || !input.needs.length || input.needs.length>12 || !focusHasProject(kinds)) return null;
    const seen=new Set<string>();
    content.needs=[];
    for (const item of input.needs) {
      if (!object(item) || Object.keys(item).length!==2 || typeof item.need!=="string" ||
          !Object.hasOwn(ROLE_BY_ID,item.need) || !member(item.pay,FOCUS_PAY) || seen.has(item.need)) return null;
      content.needs.push({need:item.need,pay:item.pay});
      seen.add(item.need);
    }
    if (content.needs[0].need!==content.need || content.needs[0].pay!==content.pay) return null;
    if (content.needs.length===1) delete content.needs;
  }
  if (input.image!==undefined) {
    if (!canonicalFocusImage(input.image)) return null;
    content.image=input.image;
  }
  if (input.photos!==undefined) {
    if (!Array.isArray(input.photos) || input.photos.length>6 || new Set(input.photos).size!==input.photos.length ||
      !input.photos.every(url => typeof url==="string" && parseFocusUpload(url)?.mime==="image/webp")) return null;
    content.photos=input.photos;
  }
  if (input.screenplay!==undefined || input.screenplayAudience!==undefined) {
    if (!kinds.includes("script") || !member(input.screenplayAudience,FOCUS_SCREENPLAY_AUDIENCES) ||
        typeof input.screenplay!=="string" || parseFocusUpload(input.screenplay)?.mime!=="application/pdf") return null;
    content.screenplay=input.screenplay;
    content.screenplayAudience=input.screenplayAudience;
  }
  if (input.clip!==undefined) {
    if (typeof input.clip!=="string" || parseFocusUpload(input.clip)?.mime!=="video/mp4") return null;
    content.clip=input.clip;
  }
  for (const [key,parse] of [["campaign",focusCampaign],["paypal",focusPayPal],["vimeo",publicFocusVideo]] as const) {
    if (input[key]===undefined) continue;
    const link = typeof input[key]==="string" && parse(input[key]);
    if (!link) return null;
    content[key]=link;
  }
  const screening=content.facts?.some(fact=>fact.type==="screening");
  if (!content.vimeo && !content.clip && (content.videoFirst || (kinds.includes("film") && !screening))) return null;
  if (input.references!==undefined) {
    const refs=parseFocusReferences(input.references);
    if (!refs) return null;
    if (refs.length) content.references=refs;
  }
  return focusContentFits(content) ? content : null;
}

export function parseFocusCommand(input: unknown, accountId: string, editor: boolean): FocusCommand | null {
  if (!object(input) || Object.keys(input).some(k=>!commands.has(k)) || input.accountId!==accountId ||
    !member(input.status,FOCUS_STATUSES)) return null;
  if (!editor && !["new","pending","review","ok","archive"].includes(input.status)) return null;
  if (editor && (input.status==="pending" || (input.status==="ok" && input.highlight===undefined))) return null;
  const next: FocusCommand = {accountId,status:input.status};
  if (input.status==="new") {
    if (editor || input.id!==undefined || input.revision!==undefined || input.content===undefined) return null;
    if (input.projectId!==undefined) {
      if (typeof input.projectId!=="string" || !PROJECT_ID.test(input.projectId)) return null;
      next.projectId=input.projectId;
    }
  } else {
    if (typeof input.id!=="string" || !FOCUS_ID.test(input.id) || !integer(input.revision,1,2147483646) ||
      input.projectId!==undefined) return null;
    next.id=input.id;
    next.revision=input.revision;
  }
  if (input.content!==undefined) {
    if (!(input.status==="new" || (editor && ["edit","review","sent"].includes(input.status)))) return null;
    const content=parseFocusContent(input.content);
    if (!content) return null;
    next.content=content;
  }
  if (!editor && ["new","ok"].includes(input.status)) {
    if (input.rights!==true) return null;
    next.rights=true;
  } else if (input.rights!==undefined) return null;
  if (input.publicationConsent!==undefined) {
    if (editor || input.status!=="new" || input.publicationConsent!==true) return null;
    next.publicationConsent=true;
  }
  if (input.message!==undefined) {
    const message=text(input.message,1000);
    if (!message) return null;
    next.message=message;
  }
  if (input.highlight!==undefined) {
    if (!editor || typeof input.highlight!=="boolean") return null;
    next.highlight=input.highlight;
  }
  if (input.scheduledAt!==undefined) {
    if (!editor || input.status!=="planned" || typeof input.scheduledAt!=="string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input.scheduledAt) ||
      !(Date.parse(input.scheduledAt)>Date.now()) || new Date(input.scheduledAt).toISOString()!==input.scheduledAt) return null;
    next.scheduledAt=input.scheduledAt;
  }
  return next;
}

export function focusByline(row: {author: string; slug: string}) {
  return {author:row.author,profileSlug:/^[a-zA-Z0-9_-]{1,128}$/.test(row.slug) ? row.slug : ""};
}

export function publicFocusProjection(input: unknown): FocusPublic | null {
  if (!object(input) || typeof input.id!=="string" || !FOCUS_ID.test(input.id) ||
    typeof input.published_at!=="string" || !Number.isFinite(Date.parse(input.published_at)) ||
    typeof input.author!=="string" || !input.author.trim() || typeof input.slug!=="string") return null;
  const content=parseFocusContent(input.content);
  if (!content) return null;
  // Editorial context for one verified public edition. Never attach it to a
  // resubmission, infer a film credit from a picture, or change member content.
  const editorial=input.id==="12b46f47-c2b6-4f5a-95ff-ab766eaa79e3" &&
    Date.parse(input.published_at)===Date.parse("2026-12-29T13:28:30.152Z") && content.kind==="funding"
    ? {project:"horrorFilm",request:"productionAndDirection",book:"Cabezas mojadas",screenplay:"Sospechoso número siete"} as const
    : undefined;
  return {...content,...(editorial && {editorial}),id:input.id,...focusByline({author:input.author,slug:input.slug}),
    highlight:input.highlight===true,publishedAt:input.published_at};
}
