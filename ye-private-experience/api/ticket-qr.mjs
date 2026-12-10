import QRCode from 'qrcode';

export async function GET(request) {
  const code = new URL(request.url).searchParams.get('code') || '';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(code)) {
    return new Response('Código inválido.', { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const svg = await QRCode.toString(code, { type: 'svg', margin: 1, width: 280, color: { dark: '#171715', light: '#fffefa' } });
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
}
