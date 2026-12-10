import { del, get, list, put } from '@vercel/blob';
import { validAdminSession } from './lib/admin-session.mjs';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function serviceReady() {
  return Boolean(process.env.BLOB_STORE_ID && (process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) && process.env.ADMIN_TOKEN?.length >= 32);
}

function sameOrigin(request) {
  const origin = request.headers.get('origin');
  try { return Boolean(origin && new URL(origin).origin === new URL(request.url).origin); }
  catch { return false; }
}

function validPathname(value) {
  return typeof value === 'string' && /^rsvps\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.json$/i.test(value);
}

async function readRecord(pathname) {
  const result = await get(pathname, { access: 'private', useCache: false });
  if (!result?.stream || result.statusCode !== 200) return null;
  const record = JSON.parse(await new Response(result.stream).text());
  if (typeof record.name !== 'string' || typeof record.attending !== 'boolean') return null;
  return { blob: result.blob, record };
}

async function requestPayload(request) {
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) throw new Error('Formato de pedido inválido.');
  try { return await request.json(); } catch { throw new Error('Não foi possível ler os dados enviados.'); }
}

export async function GET(request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405);
  if (!serviceReady()) {
    return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  }

  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);

  try {
    const blobs = [];
    let cursor;
    let hasMore = true;
    while (hasMore && blobs.length < 5000) {
      const page = await list({ prefix: 'rsvps/', limit: 1000, cursor });
      blobs.push(...page.blobs);
      hasMore = page.hasMore;
      cursor = page.cursor;
    }

    const guests = [];
    for (let offset = 0; offset < blobs.length; offset += 20) {
      const batch = await Promise.all(blobs.slice(offset, offset + 20).map(async (blob) => {
        try {
          const result = await get(blob.pathname, { access: 'private', useCache: false });
          if (!result?.stream) return null;
          const record = JSON.parse(await new Response(result.stream).text());
          if (typeof record.name !== 'string' || typeof record.attending !== 'boolean') return null;
          return { id: blob.pathname, name: record.name, attending: record.attending, companions: Number.isInteger(record.companions) ? record.companions : 0, created_at: record.created_at || blob.uploadedAt, updated_at: record.updated_at || null, checked_in: record.checked_in === true, checked_in_at: record.checked_in_at || null, history: Array.isArray(record.history) ? record.history.slice(-20) : [] };
        } catch { return null; }
      }));
      guests.push(...batch.filter(Boolean));
    }

    guests.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    return json({ guests });
  } catch {
    return json({ error: 'Não foi possível carregar as confirmações.' }, 502);
  }
}

export async function POST(request) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  if (!serviceReady()) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);
  if (!sameOrigin(request)) return json({ error: 'Origem não autorizada.' }, 403);
  let payload;
  try { payload = await requestPayload(request); } catch (error) { return json({ error: error.message }, 400); }
  const code = typeof payload.code === 'string' ? payload.code.trim() : '';
  if (payload.action !== 'checkin' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(code)) return json({ error: 'Código de entrada inválido.' }, 400);
  const pathname = `rsvps/${code}.json`;
  try {
    const current = await readRecord(pathname);
    if (!current || current.record.ticket_code !== code || current.record.attending !== true) return json({ error: 'Convite não encontrado ou sem presença confirmada.' }, 404);
    if (current.record.checked_in === true) return json({ ok: true, alreadyCheckedIn: true, name: current.record.name, companions: current.record.companions || 0, checked_in_at: current.record.checked_in_at || null });
    const checkedInAt = new Date().toISOString();
    const history = Array.isArray(current.record.history) ? current.record.history : [];
    const record = { ...current.record, checked_in: true, checked_in_at: checkedInAt, history: [...history, { at: checkedInAt, changes: ['entrada confirmada'] }].slice(-20) };
    await put(pathname, JSON.stringify(record), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ifMatch: current.blob.etag });
    return json({ ok: true, alreadyCheckedIn: false, name: record.name, companions: record.companions || 0, checked_in_at: checkedInAt });
  } catch (error) {
    if (error?.name === 'BlobPreconditionFailedError') return json({ error: 'O estado deste convite mudou. Procura novamente.' }, 409);
    return json({ error: 'Não foi possível registar a entrada.' }, 502);
  }
}

export async function PATCH(request) {
  if (request.method !== 'PATCH') return json({ error: 'Método não permitido.' }, 405);
  if (!serviceReady()) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);
  if (!sameOrigin(request)) return json({ error: 'Origem não autorizada.' }, 403);
  const pathname = new URL(request.url).searchParams.get('id');
  if (!validPathname(pathname)) return json({ error: 'Resposta inválida.' }, 400);
  let payload;
  try { payload = await requestPayload(request); } catch (error) { return json({ error: error.message }, 400); }
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  const attending = payload.attending;
  const companions = Number(payload.companions);
  if (name.length < 2 || name.length > 80 || typeof attending !== 'boolean' || !Number.isInteger(companions) || companions < 0 || companions > 2 || (!attending && companions !== 0)) {
    return json({ error: 'Confirma o nome, a resposta e o número de acompanhantes.' }, 400);
  }
  try {
    const current = await readRecord(pathname);
    if (!current) return json({ error: 'Esta resposta já não existe.' }, 404);
    const updatedAt = new Date().toISOString();
    const previous = current.record;
    const history = Array.isArray(previous.history) ? previous.history : [];
    const changes = [];
    if (previous.name !== name) changes.push('nome');
    if (previous.attending !== attending) changes.push('presença');
    if ((Number(previous.companions) || 0) !== (attending ? companions : 0)) changes.push('acompanhantes');
    const record = { ...previous, name, attending, companions: attending ? companions : 0, updated_at: updatedAt, history: [...history, { at: updatedAt, changes }].slice(-20) };
    await put(pathname, JSON.stringify(record), { access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: true, ifMatch: current.blob.etag });
    return json({ ok: true, message: 'Resposta atualizada.' });
  } catch (error) {
    if (error?.name === 'BlobPreconditionFailedError') return json({ error: 'A resposta mudou entretanto. Atualiza a lista e tenta outra vez.' }, 409);
    return json({ error: 'Não foi possível atualizar a resposta.' }, 502);
  }
}

export async function DELETE(request) {
  if (request.method !== 'DELETE') return json({ error: 'Método não permitido.' }, 405);
  if (!serviceReady()) return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  if (!validAdminSession(request)) return json({ error: 'Sessão do anfitrião inválida ou expirada.' }, 401);
  if (!sameOrigin(request)) return json({ error: 'Origem não autorizada.' }, 403);
  const pathname = new URL(request.url).searchParams.get('id');
  if (!validPathname(pathname)) return json({ error: 'Resposta inválida.' }, 400);
  try {
    const current = await readRecord(pathname);
    if (!current) return json({ error: 'Esta resposta já não existe.' }, 404);
    await del(pathname, { ifMatch: current.blob.etag });
    return json({ ok: true, message: 'Resposta removida.' });
  } catch (error) {
    if (error?.name === 'BlobPreconditionFailedError') return json({ error: 'A resposta mudou entretanto. Atualiza a lista e tenta outra vez.' }, 409);
    return json({ error: 'Não foi possível remover a resposta.' }, 502);
  }
}
