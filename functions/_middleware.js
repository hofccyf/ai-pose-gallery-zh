// Site password gate (LuckGod fork only). Password lives in Pages env var SITE_PASSWORD.
export async function onRequest(context) {
  const pw = context.env.SITE_PASSWORD;
  if (!pw) return context.next();
  const auth = context.request.headers.get('Authorization') || '';
  if (auth.startsWith('Basic ')) {
    try {
      const decoded = atob(auth.slice(6));
      const given = decoded.slice(decoded.indexOf(':') + 1);
      if (given === pw) return context.next();
    } catch (e) {}
  }
  return new Response('Password required', {
    status: 401,
    headers: { 'WWW-Authenticate': 'Basic realm="ai-pose-gallery", charset="UTF-8"' },
  });
}
