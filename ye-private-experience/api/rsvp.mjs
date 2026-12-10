import { put } from '@vercel/blob';
import { randomUUID } from 'node:crypto';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const fullAddress = process.env.EVENT_PRIVATE_ADDRESS;

function storageReady() {
  return Boolean(process.env.BLOB_STORE_ID && (process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) && fullAddress);
}

export async function GET(request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405);
  return json({ ready: storageReady() });
}

export async function POST(request) {
  if (request.method !== 'POST') return json({ error: 'Método não permitido.' }, 405);
  if (!storageReady()) return json({ error: 'O serviço de confirmações ainda não foi configurado.' }, 503);

  const origin = request.headers.get('origin');
  if (origin) {
    try {
      if (new URL(origin).origin !== new URL(request.url).origin) return json({ error: 'Origem não autorizada.' }, 403);
    } catch { return json({ error: 'Origem não autorizada.' }, 403); }
  }
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return json({ error: 'Formato de pedido inválido.' }, 415);
  }

  let payload;
  try { payload = await request.json(); }
  catch { return json({ error: 'Não foi possível ler a resposta.' }, 400); }

  if (typeof payload.website === 'string' && payload.website.trim()) {
    return json({ error: 'Não foi possível validar esta resposta.' }, 400);
  }
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2 || name.length > 80 || typeof payload.attending !== 'boolean') {
    return json({ error: 'Confirma o nome e a resposta antes de continuar.' }, 400);
  }
  const companions = payload.companions === undefined ? 0 : Number(payload.companions);
  if (!Number.isInteger(companions) || companions < 0 || companions > 2 || (!payload.attending && companions !== 0)) {
    return json({ error: 'Indica um número válido de acompanhantes.' }, 400);
  }

  const id = randomUUID();
  const record = { name, attending: payload.attending, companions: payload.attending ? companions : 0, created_at: new Date().toISOString(), checked_in: false, ...(payload.attending ? { ticket_code: id } : {}) };
  try {
    await put(`rsvps/${id}.json`, JSON.stringify(record), {
      access: 'private', contentType: 'application/json', addRandomSuffix: false,
    });
    return json({ ok: true, message: 'Resposta registada. Obrigado por responderes.', ...(payload.attending ? { invite: { address: fullAddress, ticketCode: id, attending: true, companions: record.companions } } : { invite: { attending: false, companions: 0 } }) }, 201);
  } catch {
    return json({ error: 'O serviço está temporariamente indisponível. A resposta não foi registada.' }, 502);
  }
}
