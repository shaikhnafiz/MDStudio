import { buildCookie, SESSION_COOKIE } from '../_session.js';

export default async function handler(req, res) {
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Set-Cookie', buildCookie(req, SESSION_COOKIE, '', 0));
  res.end(JSON.stringify({ ok: true }));
}
