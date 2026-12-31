// Image edit proxy (LuckGod fork only). Upstream base in env FM_BASE.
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
export async function onRequest(context) {
  const { request, env } = context;
  if (!authed(request, env)) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const base = env.FM_BASE;
  if (!base) return Response.json({ error: 'FM_BASE not configured' }, { status: 500 });
  const headers = { 'User-Agent': 'Mozilla/5.0', 'Origin': base, 'Referer': base + '/', 'Content-Type': 'application/json' };
  const url = new URL(request.url);
  if (request.method === 'GET') {
    const tid = url.searchParams.get('taskId');
    const ck = request.headers.get('X-FM-Cookie'); if (ck) headers['Cookie'] = ck;
    const r = await fetch(base + '/api/ai-photo-editor/status?taskId=' + encodeURIComponent(tid), { headers });
    return Response.json(await r.json());
  }
  const body = await request.json();
  const prompt = body.prompt || '';
  let imageUrl = body.image_url;
  if (!imageUrl && body.image_base64) {
    const bin = Uint8Array.from(atob(body.image_base64), c => c.charCodeAt(0));
    const ct = body.content_type || 'image/png';
    const fn = body.filename || 'input.png';
    const upRes = await fetch(base + '/api/ai-photo-editor/upload-url', {
      method: 'POST', headers, body: JSON.stringify({ filename: fn, content_type: ct, size: bin.length }),
    });
    const up = await upRes.json();
    const cookie = (upRes.headers.get('set-cookie') || '').split(/,(?=[^;]+=)/).map(s => s.split(';')[0].trim()).filter(Boolean).join('; ');
    if (cookie) headers['Cookie'] = cookie;
    const put = await fetch(up.uploadUrl, { method: 'PUT', headers: { 'Content-Type': ct, 'Content-Length': String(bin.length) }, body: bin.buffer });
    if (!put.ok) return Response.json({ error: 'upload failed ' + put.status }, { status: 502 });
    imageUrl = up.publicUrl;
  }
  if (!imageUrl) return Response.json({ error: 'image required' }, { status: 400 });
  const taskRes = await fetch(base + '/api/ai-photo-editor', {
    method: 'POST', headers, body: JSON.stringify({ image_urls: [imageUrl], prompt, aspect_ratio: body.aspect_ratio || null }),
  });
  const task = await taskRes.json();
  const jar = {};
  for (const part of (headers['Cookie'] || '').split('; ')) { const i = part.indexOf('='); if (i > 0) jar[part.slice(0, i)] = part; }
  for (const s of (taskRes.headers.get('set-cookie') || '').split(/,(?=[^;]+=)/)) { const kv = s.split(';')[0].trim(); const i = kv.indexOf('='); if (i > 0) jar[kv.slice(0, i)] = kv; }
  const cookie = Object.values(jar).join('; ');
  if (task.taskId) {
    headers['Cookie'] = cookie;
    for (let i = 0; i < 22; i++) {
      await new Promise(r => setTimeout(r, 5000));
      try {
        const s = await (await fetch(base + '/api/ai-photo-editor/status?taskId=' + encodeURIComponent(task.taskId), { headers })).json();
        if (s.status === 'completed' || s.status === 'failed' || s.image_url || s.result) return Response.json({ ...s, cookie });
      } catch (e) {}
    }
  }
  return Response.json({ ...task, cookie });
}
