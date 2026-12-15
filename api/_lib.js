// Shared helpers for the API routes. Files starting with "_" are not deployed as routes by Vercel.
import crypto from 'node:crypto';

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

// Run one Redis command through Upstash's REST API, e.g. redis('GET', 'key').
export async function redis(...cmd) {
  if (!REDIS_URL || !REDIS_TOKEN) {
    throw new Error('Database not connected. Add Upstash Redis to this Vercel project, then redeploy.');
  }
  const r = await fetch(REDIS_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || `Database error ${r.status}`);
  return j.result;
}

const sign = (s) =>
  crypto.createHmac('sha256', process.env.SESSION_SECRET || '').update(s).digest('base64url');

const COOKIE = 'tutor_sess';

export function makeSession(days = 30) {
  const exp = String(Date.now() + days * 864e5);
  return `${exp}.${sign(exp)}`;
}

export function isAuthed(req) {
  if (!process.env.SESSION_SECRET) return false;
  const raw = (req.headers.cookie || '')
    .split(/;\s*/)
    .find((c) => c.startsWith(COOKIE + '='));
  if (!raw) return false;
  const [exp, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!exp || !sig) return false;
  const good = sign(exp);
  if (sig.length !== good.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  return Number(exp) > Date.now();
}

export const sessionCookie = (value, maxAgeSeconds) =>
  `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAgeSeconds}`;

export const clientIp = (req) =>
  String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';

// Simple fixed-window rate limit. Returns true if the call is allowed.
export async function rateLimit(key, max, windowSeconds) {
  const n = await redis('INCR', key);
  if (n === 1) await redis('EXPIRE', key, windowSeconds);
  return n <= max;
}

export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}

export async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}
