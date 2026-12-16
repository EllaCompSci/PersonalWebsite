// POST   /api/enquiries        (public)  -> new enquiry from a website form (off unless ENQUIRY_FORM_OPEN=true)
// GET    /api/enquiries        (admin)   -> all enquiries
// PUT    /api/enquiries        (admin)   -> create or update one enquiry
// DELETE /api/enquiries?id=... (admin)   -> delete one enquiry
import crypto from 'node:crypto';
import { redis, isAuthed, clientIp, rateLimit, send, readBody } from './_lib.js';

const HASH = 'tutor:enquiries';
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const londonDate = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      // The public form is switched off. To turn it back on later, add the environment
      // variable ENQUIRY_FORM_OPEN=true in Vercel (after adding a privacy notice) and redeploy.
      if (process.env.ENQUIRY_FORM_OPEN !== 'true') {
        return send(res, 403, { error: 'The enquiry form is closed. Please email instead.' });
      }
      const b = await readBody(req);
      if (b._honey) return send(res, 200, { ok: true }); // bot trap
      const e = {
        id: crypto.randomUUID(),
        date: londonDate(),
        name: clip(b.name, 120),
        email: clip(b.email, 200),
        phone: clip(b.phone, 40),
        level: clip(b.level, 40),
        subject: clip(b.subject, 80),
        message: clip(b.message, 4000),
        status: 'New',
        source: 'Website',
      };
      if (!e.name || !e.email || !e.message) {
        return send(res, 400, { error: 'Please fill in your name, email and message.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email)) {
        return send(res, 400, { error: 'Please check your email address.' });
      }
      if (!(await rateLimit('tutor:enq:' + clientIp(req), 5, 3600))) {
        return send(res, 429, { error: 'Too many messages. Please email instead.' });
      }
      if ((await redis('HLEN', HASH)) >= 2000) return send(res, 503, { error: 'Please email instead.' });
      await redis('HSET', HASH, e.id, JSON.stringify(e));
      return send(res, 200, { ok: true });
    }

    if (!isAuthed(req)) return send(res, 401, { error: 'Not signed in' });

    if (req.method === 'GET') {
      const flat = (await redis('HGETALL', HASH)) || [];
      const out = [];
      for (let i = 1; i < flat.length; i += 2) {
        try { out.push(JSON.parse(flat[i])); } catch { /* skip bad entry */ }
      }
      return send(res, 200, out);
    }

    if (req.method === 'PUT') {
      const b = await readBody(req);
      const id = clip(b.id, 80);
      if (!id) return send(res, 400, { error: 'Missing id' });
      const json = JSON.stringify({ ...b, id });
      if (json.length > 20000) return send(res, 413, { error: 'Enquiry is too long.' });
      await redis('HSET', HASH, id, json);
      return send(res, 200, { ok: true });
    }

    if (req.method === 'DELETE') {
      const id = clip(req.query?.id, 80);
      if (!id) return send(res, 400, { error: 'Missing id' });
      await redis('HDEL', HASH, id);
      return send(res, 200, { ok: true });
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
}
