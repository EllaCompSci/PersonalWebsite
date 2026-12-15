// POST /api/login  { password }  -> sets a signed session cookie
// DELETE /api/login                -> signs out
import crypto from 'node:crypto';
import { makeSession, sessionCookie, clientIp, rateLimit, send, readBody } from './_lib.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'DELETE') {
      res.setHeader('Set-Cookie', sessionCookie('', 0));
      return send(res, 200, { ok: true });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

    const password = process.env.ADMIN_PASSWORD;
    if (!password || !process.env.SESSION_SECRET) {
      return send(res, 500, { error: 'Set ADMIN_PASSWORD and SESSION_SECRET in Vercel, then redeploy.' });
    }
    if (!(await rateLimit('tutor:login:' + clientIp(req), 10, 900))) {
      return send(res, 429, { error: 'Too many attempts. Try again in 15 minutes.' });
    }

    const body = await readBody(req);
    const given = crypto.createHash('sha256').update(String(body.password || '')).digest();
    const real = crypto.createHash('sha256').update(password).digest();
    if (!crypto.timingSafeEqual(given, real)) return send(res, 401, { error: 'Wrong password.' });

    res.setHeader('Set-Cookie', sessionCookie(makeSession(30), 30 * 86400));
    return send(res, 200, { ok: true });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
}
