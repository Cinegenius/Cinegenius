import { createHash, createHmac, timingSafeEqual } from "node:crypto";

type Ticket = { v: 1; rev: string; key: string; scope: string; offset: number; exp: number };
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export function signProjectCursor(secret: string, revision: string, key: string, scope: string, offset: number, now = Date.now()) {
  const data: Ticket = { v: 1, rev: revision, key: digest(key), scope: digest(scope), offset, exp: now + 15 * 60_000 };
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
export function readProjectCursor(secret: string, token: string, key: string, scope: string, now = Date.now()): Ticket | null {
  try {
    if (token.length > 1200) return null;
    const [body, signature, extra] = token.split(".");
    if (!body || !signature || extra !== undefined) return null;
    const expected = createHmac("sha256", secret).update(body).digest();
    const actual = Buffer.from(signature, "base64url");
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const data = JSON.parse(Buffer.from(body, "base64url").toString()) as Ticket;
    return data.v === 1 && /^\d{1,20}$/.test(data.rev) && data.key === digest(key) && data.scope === digest(scope)
      && Number.isSafeInteger(data.offset) && data.offset >= 0 && data.offset <= 10000 && Number.isSafeInteger(data.exp) && data.exp > now && data.exp <= now + 15 * 60_000 ? data : null;
  } catch { return null; }
}
