import { createHmac, timingSafeEqual } from 'node:crypto';

export const COOKIE_NAME = 'ye_host_session';
const MAX_AGE = 8 * 60 * 60;

function signature(expiry, secret) {
  return createHmac('sha256', secret).update(`ye-host:${expiry}`).digest('base64url');
}

export function createAdminCookie(secret) {
  const expiry = Math.floor(Date.now() / 1000) + MAX_AGE;
  return { value: `${expiry}.${signature(expiry, secret)}`, maxAge: MAX_AGE };
}

export function validAdminSession(request) {
  const secret = process.env.ADMIN_TOKEN;
  if (!secret || secret.length < 32) return false;
  const raw = request.headers.get('cookie') || '';
  const value = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${COOKIE_NAME}=`))?.slice(COOKIE_NAME.length + 1);
  if (!value) return false;
  const [expiry, provided, extra] = value.split('.');
  if (extra || !/^\d+$/.test(expiry || '') || Number(expiry) <= Math.floor(Date.now() / 1000) || !provided) return false;
  const expected = signature(expiry, secret);
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function cookieHeader(value, maxAge) {
  return `${COOKIE_NAME}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
}
