import { get, list } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function tokenMatches(provided, expected) {
  if (!provided || !expected) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export async function GET(request) {
  if (request.method !== 'GET') return json({ error: 'Método não permitido.' }, 405);
  const adminToken = process.env.ADMIN_TOKEN;
  if (!process.env.BLOB_STORE_ID || !(process.env.VERCEL_OIDC_TOKEN || process.env.BLOB_READ_WRITE_TOKEN) || !adminToken || adminToken.length < 32) {
    return json({ error: 'A área do anfitrião ainda não foi configurada.' }, 503);
  }

  const provided = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!tokenMatches(provided, adminToken)) return json({ error: 'Código de acesso inválido.' }, 401);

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
          return { name: record.name, attending: record.attending, created_at: record.created_at || blob.uploadedAt };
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
