// Site password gate + Xiaoniu chat widget injection (LuckGod fork only).
export async function onRequest(context) {
  const url = new URL(context.request.url);
  if (url.pathname.startsWith('/api/')) return context.next();
  const pw = context.env.SITE_PASSWORD;
  if (pw) {
    const auth = context.request.headers.get('Authorization') || '';
    let ok = false;
    if (auth.startsWith('Basic ')) {
      try {
        const d = atob(auth.slice(6));
        ok = d.slice(d.indexOf(':') + 1) === pw;
      } catch (e) {}
    }
    if (!ok) {
      return new Response('Password required', {
        status: 401,
        headers: { 'WWW-Authenticate': 'Basic realm="ai-pose-gallery", charset="UTF-8"' },
      });
    }
  }
  const resp = await context.next();
  const ct = resp.headers.get('Content-Type') || '';
  if (!ct.includes('text/html')) return resp;
  return new HTMLRewriter()
    .on('body', {
      element(el) { el.append('<script src="/xiaoniu-widget" defer></script>', { html: true }); },
    })
    .transform(resp);
}
