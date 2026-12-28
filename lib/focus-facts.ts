import type { FocusFact } from "./focus";
import { normalizeFocusExternal } from "./focus-references";

export const MAX_FOCUS_FACTS = 24;
const allowedFields = new Set(["type","name","detail","date","url","time","result"]);
const readable = (value: unknown, max: number): value is string =>
  typeof value==="string" && value.length<=max && !/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);

export function focusCalendarDate(date: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))
    && new Date(date).toISOString().slice(0,10)===date;
}

/** A private draft may contain incomplete inputs. Only the strict form may be published. */
export function parseFocusFacts(value: unknown, draft=false): FocusFact[] | null {
  if (!Array.isArray(value) || value.length>MAX_FOCUS_FACTS) return null;
  const entries: FocusFact[]=[];
  for (const row of value) {
    if (!row || typeof row!=="object" || Array.isArray(row) || Object.keys(row).some(key=>!allowedFields.has(key))) return null;
    const {type,name,detail="",date="",url="",time="",result}=row;
    if (type!=="award" && type!=="agency" && type!=="screening") return null;
    if (!readable(name,140) || !readable(detail,200) || !readable(date,10) || !readable(url,512) || !readable(time,5)) return null;
    if (result!==undefined && (type!=="award" || !["winner","nominee","selection"].includes(result))) return null;
    if (draft) { entries.push({type,name,detail,date,url,time,result}); continue; }
    if (time && (type!=="screening" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) return null;
    if (!name.trim() || (type==="screening" && !focusCalendarDate(date)) ||
        (type==="award" && date && (!/^\d{4}$/.test(date) || +date<1888 || +date>2100)) ||
        (type==="agency" && date)) return null;
    const fact:FocusFact={type,name:name.trim()};
    if (detail.trim()) fact.detail=detail.trim();
    if (date) fact.date=date;
    if (time) fact.time=time;
    if (result) fact.result=result;
    if (url.trim()) {
      const target=normalizeFocusExternal(url);
      if (!target) return null;
      fact.url=target;
    }
    entries.push(fact);
  }
  return entries;
}
