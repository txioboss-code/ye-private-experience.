import { timingSafeEqual } from 'node:crypto';
import { createAdminCookie, cookieHeader } from './lib/admin-session.mjs';

function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers } });
}

export async function POST(request) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  const expected = process.env.ADMIN_TOKEN;
  if (!expected || expected.length < 32) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  try {
    const origin = request.headers.get('origin');
    if (origin && new URL(origin).origin !== new URL(request.url).origin) return json({ error: 'Origem não autorizada.' }, 403);
    const payload = await request.json();
    const provided = typeof payload.password === 'string' ? payload.password : '';
    const left = Buffer.from(provided);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !timingSafeEqual(left, right)) return json({ error: 'Palavra-passe incorreta.' }, 401);
    const session = createAdminCookie(expected);
    return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader(session.value, session.maxAge) });
  } catch {
    return json({ error: 'Não foi possível iniciar sessão.' }, 400);
  }
}
