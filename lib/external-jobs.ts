import { FILM_DEPARTMENTS } from "@/lib/filmRoles";
import { COUNTRY_CODES } from "@/lib/places/countries";

export const permissions = ["required", "link", "granted"] as const;
export const compensation = ["unknown", "paid", "unpaid"] as const;
export const statuses = ["pending", "approved", "rejected", "hidden", "revoked", "expired"] as const;
export type JobStatus = typeof statuses[number];
export type JobNotice = {
  id: string; title: string; employer: string; country: string; city: string;
  source_url: string; apply_url: string; deadline: string; pay: typeof compensation[number];
};
export type Proposal = JobNotice & {
  permission: typeof permissions[number]; evidence: string | null; source_key: string | null;
  last_checked_at: string; agent_source: string; created_by_agent: boolean;
  trade?: string | null; language?: string | null; review_note?: string | null;
  created_by: string; status: JobStatus; revision: number;
  job_proposal_log: {status: JobStatus; actor: string; happened_at: string; revision: number; reason: string}[];
};

type Payload = Record<string, unknown>;
export function hasOnly(value: unknown, keys: string[]): value is Payload {
  return !!value && typeof value === "object" && !Array.isArray(value)
    && Object.keys(value).every(key => keys.includes(key));
}
function field(raw: unknown, limit: number) {
  if (typeof raw !== "string" || /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(raw)) return "";
  const s = raw.trim().replace(/\s+/gu, " ");
  return s.length <= limit ? s : "";
}

const excludedDomains = ["crew-united.com", "crew-united.de", "crewunited.com", "crewunited.de"];

// Links are reviewed by a person. Never fetch an untrusted URL on the server.
export function externalJobUrl(raw: unknown) {
  const s = field(raw, 1500);
  if (!/^https:\/\//i.test(s) || /[\s\\]/u.test(s)) return null;
  try {
    const url = new URL(s);
    const host = url.hostname.replace(/\.$/, "");
    if (excludedDomains.some(domain => host === domain || host.endsWith("."+domain))
      || url.username || url.password || url.port || !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)
      || /(^|\.)(cinegenius\.(co|com|de)|localhost|internal|local)$/i.test(host)
      || url.href.length > 1500) return null;
    url.hostname = host;
    return url;
  } catch { return null; }
}

function canonicalSource(url: URL) {
  const key = new URL(url);
  key.hostname = key.hostname.replace(/^www\./, "");
  key.pathname = key.pathname.replace(/\/+$/, "");
  for (const name of [...key.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid)$/i.test(name)) key.searchParams.delete(name);
  }
  key.searchParams.sort();
  // Hash routes on employer job boards can identify different positions.
  if (!/^#(\/|!\/)/.test(key.hash)) key.hash = "";
  return key.href;
}

export function parseProposal(value: unknown, now = new Date()) {
  if (!hasOnly(value, ["title","employer","city","country","source_url","source_key","apply_url","deadline","pay","permission","evidence","last_checked_at","trade","language","review_note"])) return null;
  const context = ["trade","language","review_note"].some(key=>key in value);
  const trade = field(value.trade,100), language = field(value.language,16), review_note = field(value.review_note,400);
  if (context && (!FILM_DEPARTMENTS.some(d=>d.id===trade) || !review_note || !/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-[A-Z]{2})?$/.test(language))) return null;
  const title = field(value.title, 160), employer = field(value.employer, 160), city = field(value.city, 120);
  const country = field(value.country, 2).toUpperCase();
  const source = externalJobUrl(value.source_url), apply = externalJobUrl(value.apply_url);
  const sourceKey = field(value.source_key, 160), evidence = field(value.evidence, 500);
  const pay = compensation.find(v => v === value.pay), permission = permissions.find(v => v === value.permission);
  const deadline = field(value.deadline, 10), checked = field(value.last_checked_at, 32);
  const expiry = Date.parse(deadline + "T00:00:00Z");
  if (!title || !employer || !city || !COUNTRY_CODES.some(code => code === country) || !source || !apply
    || !pay || !permission || (permission === "granted" && evidence.length < 5)
    || (value.source_key != null && value.source_key !== "" && !sourceKey)
    || (value.evidence != null && value.evidence !== "" && !evidence)
    || !/^\d{4}-\d{2}-\d{2}$/.test(deadline) || !Number.isFinite(expiry)
    || new Date(expiry).toISOString().slice(0,10) !== deadline || deadline < now.toISOString().slice(0,10)
    || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?Z$/.test(checked)
    || !Number.isFinite(Date.parse(checked)) || Date.parse(checked) > now.getTime()
    || new Date(checked).toISOString().slice(0,16) !== checked.slice(0,16)) return null;
  return {...(context ? {trade,language,review_note} : {}),title, employer, city, country, source_url:source.href, source_identity:canonicalSource(source),
    source_key:sourceKey || null, apply_url:apply.href, deadline, pay, permission,
    evidence:evidence || null, last_checked_at:new Date(checked).toISOString()};
}

export function parseDecision(value: unknown) {
  if (!hasOnly(value, ["id","revision","action","reason","evidence","verified"])) return null;
  const { id, revision, action } = value;
  const reason = field(value.reason, 500), evidence = field(value.evidence, 500);
  if (typeof id !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
    || typeof revision !== "number" || !Number.isSafeInteger(revision) || revision < 1
    || (action !== "approve" && action !== "reject" && action !== "hide" && action !== "revoke")
    || (action === "approve" ? value.verified !== "yes" : value.verified !== undefined)
    || reason.length < 5 || (value.evidence != null && value.evidence !== "" && (action !== "approve" || evidence.length < 5))) return null;
  return {id, revision, action, reason, evidence:evidence || null};
}
