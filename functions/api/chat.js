// OpenAI-compatible proxy to Adaption Labs (LuckGod fork only).
// Auth: Bearer <SITE_PASSWORD> or Basic password. Key stays in env ADAPTION_KEY.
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
    try {
      const d = atob(auth.slice(6));
      return d.slice(d.indexOf(':') + 1) === pw;
    } catch (e) { return false; }
  }
  return false;
}
export async function onRequest(context) {
  const { request, env } = context;
  if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (!authed(request, env)) {
    return Response.json({ error: { message: 'unauthorized' } }, { status: 401, headers: CORS });
  }
  const url = new URL(request.url);
  const sub = url.pathname.replace(/^\/api/, ''); // /chat or /chat/completions or /models
  const target = 'https://api.prod.adaptionlabs.ai/api/v1' + (sub === '/chat' ? '/chat/completions' : sub);
  const init = {
    method: request.method,
    headers: {
      'Authorization': 'Bearer ' + env.ADAPTION_KEY,
      'Content-Type': 'application/json',
    },
  };
  if (request.method === 'POST') init.body = await request.text();
  const resp = await fetch(target, init);
  const headers = new Headers(resp.headers);
  for (const [k, v] of Object.entries(CORS)) headers.set(k, v);
  return new Response(resp.body, { status: resp.status, headers });
}
