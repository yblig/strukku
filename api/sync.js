// Sinkron data StrukKu antara HP kasir dan HP owner.
// Satu toko = satu file JSON privat di Vercel Blob: stores/<kode>/db.json
//   { auth: sha256(kunci), t: waktu terakhir, cols: { sales: { id: { r, t } } }, tomb: { sales: { id: t } }, singles: { settings: { v, t } } }
// Klien mengirim perubahan miliknya (ups/dels/singles) lalu menerima perubahan sejak `since`.
// Penulisan memakai ETag (ifMatch) supaya dua HP yang sinkron bersamaan tidak saling menimpa.
import { get, put, BlobPreconditionFailedError, BlobNotFoundError } from '@vercel/blob';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const COLS = new Set(['categories', 'products', 'sales', 'finance', 'customers', 'stockLog', 'shifts', 'vouchers', 'payables', 'bills', 'todos', 'activity', 'deposits', 'promos', 'pickups', 'complaints']);
const SINGLES = new Set(['settings', 'counter', 'queue', 'shift', 'logo', 'qris']);
const ID_RE = /^[A-Z0-9]{8}$/;
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // tanpa I, O, 0, 1 supaya tidak salah ketik

// APK (Capacitor) berjalan dari https://localhost, jadi permintaan ke sini lintas asal (CORS).
// Aman pakai '*': tidak ada cookie, akses dijaga kode toko + kunci.
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS } });
const sha = s => createHash('sha256').update(String(s)).digest('hex');
const code = n => Array.from(randomBytes(n), b => ALPHA[b % ALPHA.length]).join('');
const path = id => `stores/${id}/db.json`;

async function readDb(id) {
  try {
    const res = await get(path(id), { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200) return null;
    const text = await new Response(res.stream).text();
    // get() bisa mengembalikan ETag lemah (W/"…") karena kompresi; put(ifMatch) butuh yang kuat
    return { db: JSON.parse(text), etag: String(res.blob.etag || '').replace(/^W\//, '') };
  } catch (e) {
    if (e instanceof BlobNotFoundError) return null;
    throw e;
  }
}
const writeDb = (id, db, etag) => put(path(id), JSON.stringify(db), {
  access: 'private', contentType: 'application/json', addRandomSuffix: false, allowOverwrite: !!etag, cacheControlMaxAge: 60, ...(etag ? { ifMatch: etag } : {})
});

function authOk(db, key) {
  const a = Buffer.from(db.auth || '', 'hex'); const b = Buffer.from(sha(key), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

// gabungkan kiriman klien ke db, kembalikan perubahan sejak `since` milik klien lain
function apply(db, body, now) {
  const sent = {}; const sentSingles = new Set();
  for (const [col, recs] of Object.entries(body.ups || {})) {
    if (!COLS.has(col) || !Array.isArray(recs)) continue;
    const c = (db.cols[col] ||= {}); sent[col] = new Set();
    for (const r of recs) { if (!r || typeof r.id !== 'string') continue; c[r.id] = { r, t: now }; sent[col].add(r.id); if (db.tomb[col]) delete db.tomb[col][r.id]; }
  }
  for (const [col, ids] of Object.entries(body.dels || {})) {
    if (!COLS.has(col) || !Array.isArray(ids)) continue;
    const t = (db.tomb[col] ||= {});
    for (const id of ids) { if (db.cols[col]) delete db.cols[col][id]; t[id] = now; (sent[col] ||= new Set()).add(id); }
  }
  for (const [k, v] of Object.entries(body.singles || {})) {
    if (!SINGLES.has(k)) continue;
    if (k === 'counter') { const cur = db.singles.counter?.v || 0; db.singles.counter = { v: Math.max(cur, Number(v) || 0), t: now }; }
    else if (k === 'settings') db.singles.settings = { v: { ...(db.singles.settings?.v || {}), ...v }, t: now };
    else db.singles[k] = { v, t: now };
    sentSingles.add(k);
  }
  const since = Number(body.since) || 0;
  const out = { cols: {}, tomb: {}, singles: {} };
  for (const [col, c] of Object.entries(db.cols)) {
    const l = []; for (const [id, x] of Object.entries(c)) if (x.t > since && !sent[col]?.has(id)) l.push(x.r);
    if (l.length) out.cols[col] = l;
  }
  for (const [col, t] of Object.entries(db.tomb)) {
    const l = []; for (const [id, at] of Object.entries(t)) if (at > since && !sent[col]?.has(id)) l.push(id);
    if (l.length) out.tomb[col] = l;
  }
  for (const [k, x] of Object.entries(db.singles)) if (x.t > since && (!sentSingles.has(k) || k === 'counter' || k === 'settings')) out.singles[k] = x.v;
  return out;
}

export async function POST(request) {
  try { return await handle(request); }
  catch (e) { return json(500, { error: 'Server gagal: ' + (e?.message || 'tidak diketahui') }); }
}

async function handle(request) {
  let body;
  try { body = await request.json(); } catch { return json(400, { error: 'Data tidak valid' }); }

  // buat toko baru: dapat kode toko + kunci rahasia
  if (body.action === 'create') {
    for (let i = 0; i < 5; i++) {
      const id = code(8); const key = code(16);
      if (await readDb(id)) continue;
      const now = Date.now();
      await writeDb(id, { v: 1, auth: sha(key), created: now, name: String(body.name || '').slice(0, 80), t: now, cols: {}, tomb: {}, singles: {} });
      return json(200, { store: id, key, t: 0 });
    }
    return json(500, { error: 'Gagal membuat kode toko, coba lagi' });
  }

  const id = String(body.store || '').toUpperCase(); const key = String(body.key || '');
  if (!ID_RE.test(id) || key.length < 12) return json(400, { error: 'Kode toko tidak valid' });

  for (let attempt = 0; attempt < 6; attempt++) {
    const cur = await readDb(id);
    if (!cur) return json(404, { error: 'Kode toko tidak ditemukan' });
    const { db, etag } = cur;
    if (!authOk(db, key)) return json(403, { error: 'Kunci toko salah' });
    const now = Math.max(Date.now(), (db.t || 0) + 1);
    const changed = Object.keys(body.ups || {}).length || Object.keys(body.dels || {}).length || Object.keys(body.singles || {}).length;
    db.cols ||= {}; db.tomb ||= {}; db.singles ||= {};
    const out = apply(db, body, now);
    if (changed) {
      db.t = now;
      if (body.device) { db.devices ||= {}; db.devices[String(body.device).slice(0, 40)] = { role: body.role, at: now }; }
      try { await writeDb(id, db, etag); }
      catch (e) { if (e instanceof BlobPreconditionFailedError) { await new Promise(r => setTimeout(r, 120 + Math.random() * 300)); continue; } throw e; }
    }
    return json(200, { t: changed ? now : db.t || 0, changes: out, name: db.name || '', devices: db.devices || {} });
  }
  return json(409, { error: 'Sedang sibuk, coba lagi sebentar' });
}

export function GET() { return json(200, { ok: true, service: 'strukku-sync' }); }
export function OPTIONS() { return new Response(null, { status: 204, headers: CORS }); }
