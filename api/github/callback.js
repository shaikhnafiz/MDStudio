import {
  buildCookie,
  getOrigin,
  parseCookies,
  sealSession,
  SESSION_COOKIE,
  STATE_COOKIE,
} from '../_session.js';

export default async function handler(req, res) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    res.statusCode = 302;
    res.setHeader('Location', '/?github_auth=not_configured');
    res.end();
    return;
  }

  const url = new URL(req.url || '/', getOrigin(req));
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  if (error || !code) {
    res.statusCode = 302;
    res.setHeader('Set-Cookie', buildCookie(req, STATE_COOKIE, '', 0));
    res.setHeader('Location', '/?github_auth=denied');
    res.end();
    return;
  }

  const cookies = parseCookies(req);
  if (!state || cookies[STATE_COOKIE] !== state) {
    res.statusCode = 302;
    res.setHeader('Set-Cookie', buildCookie(req, STATE_COOKIE, '', 0));
    res.setHeader('Location', '/?github_auth=state_mismatch');
    res.end();
    return;
  }

  const redirectUri = `${getOrigin(req)}/api/github/callback`;

  try {
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    const tokenJson = await tokenRes.json();
    if (!tokenJson.access_token) {
      res.statusCode = 302;
      res.setHeader('Set-Cookie', buildCookie(req, STATE_COOKIE, '', 0));
      res.setHeader('Location', '/?github_auth=token_error');
      res.end();
      return;
    }

    const sealed = sealSession({
      accessToken: tokenJson.access_token,
      createdAt: Date.now(),
    });

    if (!sealed) {
      res.statusCode = 302;
      res.setHeader('Location', '/?github_auth=session_error');
      res.end();
      return;
    }

    res.statusCode = 302;
    res.setHeader('Set-Cookie', [
      buildCookie(req, STATE_COOKIE, '', 0),
      buildCookie(req, SESSION_COOKIE, sealed, 60 * 60 * 24 * 30),
    ]);
    res.setHeader('Location', '/?github_auth=connected');
    res.end();
  } catch {
    res.statusCode = 302;
    res.setHeader('Set-Cookie', buildCookie(req, STATE_COOKIE, '', 0));
    res.setHeader('Location', '/?github_auth=error');
    res.end();
  }
}
