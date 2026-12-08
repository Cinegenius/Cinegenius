import {createHmac, timingSafeEqual} from 'node:crypto';
import {ADMIN_PASSWORD_SECONDS} from './admin-password-policy';

type Identity = {userId: string | null; sessionId: string | null};
function signature(expires: number, identity: Identity, secret: string) {
  return createHmac('sha256', secret).update(JSON.stringify(['cinegenius:admin-password:v1', identity.userId, identity.sessionId, expires])).digest('base64url');
}
/** No password, address or role is stored in this host-only, session-bound token. */
export function issueAdminPasswordToken(identity: Identity, secret: string | undefined, now = Date.now()) {
  if (!identity.userId || !identity.sessionId || !secret) throw new Error('admin_password_unavailable');
  const expires = Math.floor(now / 1000) + ADMIN_PASSWORD_SECONDS;
  return {token: `v1.${expires}.${signature(expires, identity, secret)}`, expires: expires * 1000};
}
export function adminPasswordTokenExpiry(token: string | undefined, identity: Identity, secret: string | undefined, now = Date.now()): number | null {
  if (!identity.userId || !identity.sessionId || !secret || !token || token.length > 100) return null;
  const match = /^v1\.(\d{10})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match) return null;
  const expires = Number(match[1]);
  if (expires * 1000 <= now || expires > Math.floor(now / 1000) + ADMIN_PASSWORD_SECONDS) return null;
  const expected = Buffer.from(signature(expires, identity, secret));
  const supplied = Buffer.from(match[2]);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected) ? expires * 1000 : null;
}
