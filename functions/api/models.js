// Models list proxy (LuckGod fork only)
export async function onRequest(context) {
  const { request, env } = context;
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
  const pw = env.SITE_PASSWORD;
  const auth = request.headers.get('Authorization') || '';
  let ok = !pw || auth === 'Bearer ' + pw;
  if (!ok && auth.startsWith('Basic ')) { try { const d = atob(auth.slice(6)); ok = d.slice(d.indexOf(':') + 1) === pw; } catch (e) {} }
  if (!ok) return Response.json({ error: { message: 'unauthorized' } }, { status: 401, headers: CORS });
  const r = await fetch('https://api.prod.adaptionlabs.ai/api/v1/models', { headers: { 'Authorization': 'Bearer ' + env.ADAPTION_KEY } });
  const headers = new Headers(r.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(r.body, { status: r.status, headers });
}
