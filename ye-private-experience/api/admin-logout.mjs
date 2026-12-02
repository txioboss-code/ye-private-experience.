import { COOKIE_NAME } from './lib/admin-session.mjs';

export async function GET() {
  return new Response(null, { status: 302, headers: { Location: '/', 'Cache-Control': 'no-store', 'Set-Cookie': `${COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` } });
}
