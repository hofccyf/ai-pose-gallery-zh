// AI relay with fallback channels (LuckGod fork only)
// Order: Adaption -> AgentRouter -> TokenRouter -> rqez -> Salgrouter. Magpie is LAN-only, excluded.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
function authed(req, env) {
  const pw = env.SITE_PASSWORD;
  if (!pw) return true;
  const auth = req.headers.get('Authorization') || '';
  if (auth === 'Bearer ' + pw) return true;
  if (auth.startsWith('Basic ')) {
    try { const d = atob(auth.slice(6)); return d.slice(d.indexOf(':') + 1) === pw; } catch (e) { return false; }
  }
  return false;
}
function channels(env) {
  return [
    { name: 'adaption', base: 'https://api.prod.adaptionlabs.ai/api/v1', key: env.ADAPTION_KEY, model: null },
    { name: 'agentrouter', base: env.AR_BASE, key: env.AR_KEY, model: env.AR_MODEL },
    { name: 'tokenrouter', base: env.TR_BASE, key: env.TR_KEY, model: env.TR_MODEL },
    { name: 'rqez', base: env.RQEZ_BASE, key: env.RQEZ_KEY, model: env.RQEZ_MODEL },
    { name: 'salgrouter', base: env.SALG_BASE, key: env.SALG_KEY, model: env.SALG_MODEL },
  ].filter(c => c.base && c.key);
}
export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (!authed(request, env)) return Response.json({ error: { message: 'unauthorized' } }, { status: 401, headers: CORS });
  const bodyText = await request.text();
  let payload = null;
  try { payload = JSON.parse(bodyText); } catch (e) {}
  let lastError = 'no channel available';
  for (const ch of channels(env)) {
    try {
      let body = bodyText;
      if (payload && ch.model) body = JSON.stringify({ ...payload, model: ch.model });
      const r = await fetch(ch.base + '/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + ch.key },
        body,
      });
      if (r.ok) {
        const headers = new Headers(r.headers);
        for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
        headers.set('X-Relay-Channel', ch.name);
        return new Response(r.body, { status: r.status, headers });
      }
      lastError = ch.name + ' HTTP ' + r.status;
    } catch (e) {
      lastError = ch.name + ' ' + e.message;
    }
  }
  return Response.json({ error: { message: 'all channels failed: ' + lastError } }, { status: 502, headers: CORS });
}
