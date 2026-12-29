import crypto from 'node:crypto';
import { buildCookie, getOrigin, STATE_COOKIE } from '../_session.js';

export default async function handler(req, res) {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    res.statusCode = 302;
    res.setHeader('Location', '/?github_auth=not_configured');
    res.end();
    return;
  }

  const state = crypto.randomBytes(16).toString('hex');
  const origin = getOrigin(req);
  const redirectUri = `${origin}/api/github/callback`;

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    state,
  });

  // OAuth Apps require explicit "repo" scope for private + public repos.
  // GitHub Apps ignore "scope" because permissions are configured on the App itself.
  if (!clientId.startsWith('Iv')) {
    params.set('scope', 'repo');
  }

  res.statusCode = 302;
  res.setHeader('Set-Cookie', buildCookie(req, STATE_COOKIE, state, 600));
  res.setHeader('Location', `https://github.com/login/oauth/authorize?${params.toString()}`);
  res.end();
}
