import {createHash} from 'node:crypto';
export type WebsiteEvent = {id: string; title: string; text: string; date: string; location: string; url: string; expires: string | null; cancelled: boolean};
export type WebsiteSnapshot = {events: WebsiteEvent[]; sourceUrl: string; hash: string; format: 'events' | 'calendar' | 'seminars'};
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
export function plain(value: unknown, max = 4000): string {
  if (typeof value !== 'string') return '';
  return value.replace(/<(script|style|template|noscript)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<br\s*\/?\s*>|<\/p>|<\/li>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_, s: string) => {const n = s[0].toLowerCase() === 'x' ? parseInt(s.slice(1), 16) : Number(s); return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : '';})
    .replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash);/g, (_, s: string) => ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' ',ndash:'–',mdash:'—'}[s] || ''))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[\t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}
export function websiteUrl(value: unknown, base?: string): string | null {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try { const u = new URL(value, base); if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443') || !u.hostname.includes('.')) return null; u.hash = ''; return u.href; } catch { return null; }
}
export function sameWebsite(a: string, b: string): boolean {
  try {const x=new URL(a),y=new URL(b);return ['http:','https:'].includes(x.protocol)&&['http:','https:'].includes(y.protocol)&&!x.username&&!x.password&&!y.username&&!y.password&&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'');}catch{return false;}
}
function eventDate(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/.test(value) || !Number.isFinite(Date.parse(value))) return '';
  const date = value.slice(0,10);
  return new Date(date).toISOString().slice(0,10) === date ? value : '';
}
function expiry(value: string): string | null {
  // A source without an explicit timezone is displayed verbatim, not interpreted in the server timezone.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value+'T23:59:59.999Z';
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? new Date(value).toISOString() : null;
}
function structured(source: string, url: string): WebsiteEvent[] {
  const result: WebsiteEvent[] = []; let nodes = 0;
  const visit = (v: unknown, depth = 0) => {
    if (++nodes > 3000 || depth > 12 || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) {v.forEach(x => visit(x, depth+1)); return;}
    const o = v as Record<string, unknown>; const types = [o['@type']].flat();
    if (types.some(x => typeof x === 'string' && /^(?:https?:\/\/schema\.org\/)?(?:Event|EducationEvent|CourseInstance|BusinessEvent)$/.test(x))) {
      const title = plain(o.name, 180), start = eventDate(o.startDate), end = eventDate(o.endDate);
      const target = websiteUrl(o.url, url) || url;
      const loc = o.location as Record<string, unknown> | undefined;
      if (!title || !start || (o.endDate && !end) || (end && Date.parse(end)<Date.parse(start))) throw new Error('source_invalid');
      result.push({id: hash(String(o['@id'] || [target,title,start].join('|'))),title,text:plain(o.description),date:[start,end && end!==start?end:''].filter(Boolean).join(' – '),location:plain(typeof o.location==='string'?o.location:loc?.name,180),url:target,expires:expiry(end || start),cancelled:typeof o.eventStatus==='string' && /EventCancelled$/.test(o.eventStatus)});
    }
    Object.values(o).forEach(x => {if (x && typeof x==='object') visit(x, depth+1);});
  };
  if (/^\s*[\[{]/.test(source)) {let value;try {value=JSON.parse(source);} catch {throw new Error('source_invalid');}visit(value); }
  else for (const m of source.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script\s*>/gi)) {let value;try{value=JSON.parse(m[1]);}catch{throw new Error('source_invalid');}visit(value);}
  return result;
}
function calendar(source: string, url: string): WebsiteEvent[] {
  if (!source.trimStart().startsWith('BEGIN:VCALENDAR')) return [];
  if (!source.includes('END:VCALENDAR')) throw new Error('source_invalid');
  const events: WebsiteEvent[] = [];
  for (const match of source.replace(/\r?\n[ \t]/g,'').matchAll(/BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT/g)) {
    if (/^DT(?:START|END);[^:\n]*TZID=/m.test(match[1])) throw new Error('source_unsupported');
    const fields = new Map(match[1].split(/\r?\n/).map(line => {const i=line.indexOf(':'); return [line.slice(0,i).split(';')[0],line.slice(i+1).replace(/\\[nN]/g,'\n').replace(/\\([,;\\])/g,'$1')];}));
    // Recurrences need expansion and timezone rules. Never publish only their first occurrence as a complete schedule.
    if (fields.has('RRULE') || fields.has('RDATE') || fields.has('RECURRENCE-ID')) throw new Error('source_unsupported');
    const convert=(v='') => v.replace(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/,(_,y,m,d,h,mi,s,z)=>`${y}-${m}-${d}${h?`T${h}:${mi}:${s}${z||''}`:''}`);
    const start=eventDate(convert(fields.get('DTSTART'))), title=plain(fields.get('SUMMARY'),180), uid=fields.get('UID');
    let end=eventDate(convert(fields.get('DTEND')));
    if (!start || !title || !uid || (fields.has('DTEND')&&!end) || (end && Date.parse(end)<Date.parse(start))) throw new Error('source_invalid');
    // RFC 5545 all-day DTEND is exclusive. A one-day event must not appear as two days.
    if (end && start.length===10 && end.length===10) {if(end<=start)throw new Error('source_invalid');end=new Date(Date.parse(end)-86400000).toISOString().slice(0,10);}
    events.push({id:hash(uid),title,text:plain(fields.get('DESCRIPTION')),date:[start,end && end!==start?end:''].filter(Boolean).join(' – '),location:plain(fields.get('LOCATION'),180),url:websiteUrl(fields.get('URL'),url)||url,expires:expiry(end||start),cancelled:fields.get('STATUS')==='CANCELLED'});
  }
  return events;
}
const months=['januar','februar','märz','april','mai','juni','juli','august','september','oktober','november','dezember'];
function germanLastDate(s:string): string | null {
  const dates=[...s.matchAll(/(\d{1,2})\.?\s*(Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember)\.?\s+(20\d{2})/gi)];
  if (!dates.length) return null;
  return dates.map(m=>eventDate(`${m[3]}-${String(months.indexOf(m[2].toLowerCase())+1).padStart(2,'0')}-${m[1].padStart(2,'0')}`)).filter(Boolean).map(d=>d+'T23:59:59.999Z').sort().at(-1)||null;
}
function seminars(source: string, url: string, now: number): WebsiteEvent[] {
  const events: WebsiteEvent[]=[];
  // Conservative labelled-course extraction also works for equivalent non-WordPress pages. No arbitrary page text is turned into news.
  for (const m of source.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2\s*>([\s\S]*?)(?=<h2\b|<footer\b|$)/gi)) {
    const title=plain(m[1],180), paragraphs=[...m[2].matchAll(/<p\b[^>]*>([\s\S]*?)<\/p\s*>/gi)].map(p=>plain(p[1])).filter(Boolean);
    if (!title || !paragraphs.some(p=>/^(Dauer|Duration|Durée|Duración|Duração)\s*:/i.test(p)) || !paragraphs.some(p=>/^(Kosten|Price|Prix|Precio|Preço|Abschluss|Qualification)\s*:/i.test(p))) continue;
    const timing=paragraphs.filter(p=>!/^(Dauer|Duration|Durée|Duración|Duração|Kosten|Price|Prix|Precio|Preço|Abschluss|Qualification)\s*:/i.test(p)&&/20\d{2}|auf Anfrage|on request|sur demande|a consultar/i.test(p));
    const current=timing.filter(p=>{const d=germanLastDate(p);return !d||Date.parse(d)>=now;});
    if (timing.length && !current.length) {events.push({id:hash(url+'|'+title),title,text:'',date:'',location:'',url,expires:germanLastDate(timing.join(' ')),cancelled:false});continue;}
    const kept=paragraphs.filter(p=>!timing.includes(p)||current.includes(p));
    const href=m[1].match(/href\s*=\s*["']([^"']+)["']/i)?.[1];
    const target=websiteUrl(href,url)||url;
    const known=current.map(germanLastDate).filter((x):x is string=>!!x).sort();
    const uncertain=current.some(p=>!germanLastDate(p)||/\b(start|beginnt|begins)\b/i.test(p));
    events.push({id:hash(target+'|'+title),title,text:kept.join('\n').slice(0,4000),date:current.join('\n').slice(0,1200),location:'',url:target,expires:known.length&&!uncertain?known.at(-1)!:null,cancelled:false});
  }
  return events;
}
export function extractWebsite(source: string, url: string, now=Date.now()): WebsiteSnapshot {
  if (Buffer.byteLength(source)>2_000_000) throw new Error('source_large');
  let events=structured(source,url);let format: WebsiteSnapshot['format']='events';
  if (!events.length && source.trimStart().startsWith('BEGIN:VCALENDAR')) {events=calendar(source,url);format='calendar';}
  if (!events.length && format!=='calendar') {events=seminars(source,url,now);format='seminars';}
  if ((!events.length && format!=='calendar') || events.length>100) throw new Error('source_unsupported');
  const unique=new Map<string,WebsiteEvent>();
  for (const event of events) {const old=unique.get(event.id);if (old && JSON.stringify(old)!==JSON.stringify(event)) throw new Error('source_ambiguous');unique.set(event.id,event);}
  const normalized=[...unique.values()].filter(e=>!e.expires || Date.parse(e.expires)>=now).sort((a,b)=>a.id.localeCompare(b.id));
  if (Buffer.byteLength(JSON.stringify(normalized))>180_000) throw new Error('source_large');
  return {events:normalized,sourceUrl:url,hash:hash(JSON.stringify(normalized)),format};
}
export function discoveryLinks(source: string, url: string): string[] {
  return [...new Set([...source.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a\s*>/gi)].filter(m=>/seminar|workshop|termine|calendar|events|courses|cours|cursos|agenda/i.test(m[1]+' '+plain(m[2],120))).map(m=>websiteUrl(m[1],url)).filter((v):v is string=>!!v&&v!==url&&sameWebsite(v,url)))].slice(0,4);
}
