// GET /api/data            -> all admin data (students, lessons, payments, expenses, settings)
// PUT /api/data {baseV, data} -> save; refused with 409 if it changed elsewhere since baseV
import { redis, isAuthed, send, readBody } from './_lib.js';

const KEY = 'tutor:data';
const LISTS = ['students', 'lessons', 'payments', 'expenses'];

export default async function handler(req, res) {
  try {
    if (!isAuthed(req)) return send(res, 401, { error: 'Not signed in' });

    const raw = await redis('GET', KEY);
    const current = raw ? JSON.parse(raw) : { v: 0, settings: {} };
    for (const k of LISTS) if (!Array.isArray(current[k])) current[k] = [];

    if (req.method === 'GET') return send(res, 200, current);

    if (req.method === 'PUT') {
      const body = await readBody(req);
      if (!body.data || typeof body.data !== 'object') return send(res, 400, { error: 'Missing data' });
      if ((body.baseV || 0) !== (current.v || 0)) {
        return send(res, 409, { error: 'Changed on another device', current });
      }
      const next = { ...body.data, v: (current.v || 0) + 1, savedAt: new Date().toISOString() };
      for (const k of LISTS) if (!Array.isArray(next[k])) next[k] = [];
      if (typeof next.settings !== 'object' || !next.settings) next.settings = {};

      const json = JSON.stringify(next);
      if (json.length > 900_000) return send(res, 413, { error: 'Data is too large to save.' });

      await redis('SET', KEY, json);
      // Daily safety copy, kept for 60 days.
      await redis('SET', 'tutor:backup:' + next.savedAt.slice(0, 10), json, 'EX', 60 * 86400);
      return send(res, 200, { v: next.v, savedAt: next.savedAt });
    }

    return send(res, 405, { error: 'Method not allowed' });
  } catch (e) {
    return send(res, 500, { error: e.message });
  }
}
