import { get, put } from '@vercel/blob';
import { validAdminSession } from './lib/admin-session.mjs';

const ROSTER_PATH = 'rsvps/invited-roster.json';
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const ready = () => Boolean(process.env.BLOB_STORE_ID && (process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) && process.env.ADMIN_TOKEN?.length >= 32);
function sameOrigin(request) {
  try { return Boolean(request.headers.get('origin') && new URL(request.headers.get('origin')).origin === new URL(request.url).origin); }
  catch { return false; }
}

export async function GET(request) {
  if (!ready()) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);
  try {
    const result = await get(ROSTER_PATH, { access: 'private', useCache: false });
    if (!result?.stream || result.statusCode !== 200) return json({ names: [] });
    const data = JSON.parse(await new Response(result.stream).text());
    return json({ names: Array.isArray(data.names) ? data.names : [] });
  } catch { return json({ names: [] }); }
}

export async function PUT(request) {
  if (!ready()) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);
  if (!sameOrigin(request)) return json({ error: 'Origem não autorizada.' }, 403);
  try {
    const payload = await request.json();
    if (!Array.isArray(payload.names) || payload.names.length > 2000 || payload.names.some((name) => typeof name !== 'string')) return json({ error: 'A lista deve conter até 2.000 nomes.' }, 400);
    const unique = new Map();
    for (const raw of payload.names) {
      const name = raw.trim().replace(/\s+/g, ' ');
      if (name.length < 2 || name.length > 80) continue;
      const key = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt');
      if (!unique.has(key)) unique.set(key, name);
    }
    const names = [...unique.values()].slice(0, 2000);
    await put(ROSTER_PATH, JSON.stringify({ names, updated_at: new Date().toISOString() }), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true });
    return json({ ok: true, count: names.length, names });
  } catch { return json({ error: 'Não foi possível guardar a lista prevista.' }, 502); }
}
