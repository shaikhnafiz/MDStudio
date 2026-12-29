import { buildCookie, parseCookies, SESSION_COOKIE, unsealSession } from '../_session.js';

export default async function handler(req, res) {
  const configured = Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
  );

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (!configured) {
    res.statusCode = 200;
    res.end(JSON.stringify({ configured: false, connected: false }));
    return;
  }

  const cookies = parseCookies(req);
  const session = unsealSession(cookies[SESSION_COOKIE]);

  if (!session?.accessToken) {
    res.statusCode = 200;
    res.end(JSON.stringify({ configured: true, connected: false }));
    return;
  }

  try {
    const userRes = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'MDStudio',
      },
    });

    if (!userRes.ok) {
      res.statusCode = 200;
      res.setHeader('Set-Cookie', buildCookie(req, SESSION_COOKIE, '', 0));
      res.end(JSON.stringify({ configured: true, connected: false }));
      return;
    }

    const user = await userRes.json();
    res.statusCode = 200;
    res.end(
      JSON.stringify({
        configured: true,
        connected: true,
        token: session.accessToken,
        user: {
          login: user.login,
          name: user.name || user.login,
          avatar_url: user.avatar_url,
        },
      })
    );
  } catch {
    res.statusCode = 200;
    res.end(JSON.stringify({ configured: true, connected: false }));
  }
}
