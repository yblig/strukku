// Sinkron HP kasir ↔ HP owner lewat /api/sync (Vercel Blob).
// Tiap rekaman dibandingkan dengan sidik (hash) terakhir yang sudah terkirim, jadi hanya
// yang berubah yang dikirim. Perubahan dari HP lain diterapkan tanpa dianggap perubahan lokal.
import { create } from 'zustand';
import { Capacitor } from '@capacitor/core';
import { useStore } from '../store.js';
import { storage } from './storage.js';

export const COLS = ['categories', 'products', 'sales', 'finance', 'customers', 'stockLog', 'shifts', 'vouchers', 'payables', 'bills', 'todos', 'activity', 'deposits', 'promos', 'pickups', 'complaints'];
const SINGLES = ['counter', 'queue', 'shift', 'logo', 'qris'];
// pengaturan yang khusus perangkat ini (printer, tampilan, PIN, peran) tidak ikut sinkron
const LOCAL_SETTINGS = new Set(['printerAddress', 'printerName', 'paper', 'autoPrint', 'copies', 'feedLines', 'autoCut', 'theme', 'bigText', 'sound', 'haptics', 'fullscreen', 'shortcuts', 'tts', 'confetti', 'cashier', 'lastBackup', 'onboarded', 'pin', 'pinQ', 'pinA', 'lock', 'role', 'brand', 'scanBtn']);

// ganti ke alamat web saat berjalan di APK (WebView tidak punya /api sendiri)
const API = (Capacitor.isNativePlatform() || location.hostname === 'localhost' ? 'https://strukku-eight.vercel.app' : '') + '/api/sync';
const INTERVAL = { kasir: 10 * 60e3, owner: 10 * 60e3, full: 10 * 60e3 };
const CHUNK = 2.5e6; // batas kiriman per permintaan (Vercel maks 4,5 MB)

export const useSync = create(() => ({ busy: false, error: '', pending: 0 }));
// panggil setelah storage.init() (di main.jsx) supaya kode toko terbaca dari penyimpanan HP
export const loadSyncMeta = () => useSync.setState({ ...storage.get('sync', {}) });
const saveMeta = () => { const { store, key, since, hashes, device, last, name } = useSync.getState(); storage.set('sync', { store, key, since, hashes, device, last, name }); };
export const linked = () => !!useSync.getState().store;

function h(o) { const s = JSON.stringify(o) ?? ''; let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36) + s.length.toString(36); }
const sharedSettings = s => Object.fromEntries(Object.entries(s).filter(([k]) => !LOCAL_SETTINGS.has(k)));

// hitung yang berubah sejak sinkron terakhir
function diff() {
  const st = useStore.getState(); const hashes = useSync.getState().hashes || {};
  const ups = {}; const dels = {}; const singles = {}; const sent = {};
  let n = 0;
  for (const col of COLS) {
    const prev = hashes[col] || {}; const now = {};
    for (const r of st[col] || []) { if (!r?.id) continue; const hv = h(r); now[r.id] = hv; if (prev[r.id] !== hv) { (ups[col] ||= []).push(r); n++; } }
    for (const id of Object.keys(prev)) if (!(id in now)) { (dels[col] ||= []).push(id); n++; }
    sent[col] = now;
  }
  const ss = sharedSettings(st.settings); const prevS = hashes._s || {};
  for (const [k, v] of Object.entries(ss)) if (prevS[k] !== h(v)) { (singles.settings ||= {})[k] = v; n++; }
  for (const k of SINGLES) { const hv = h(st[k] ?? null); if ((hashes._single || {})[k] !== hv) { singles[k] = st[k] ?? null; n++; } }
  return { ups, dels, singles, n };
}

// terapkan perubahan dari HP lain; rekaman yang sedang diubah di HP ini (belum terkirim) tidak ditimpa
function applyRemote(changes, dirty) {
  const st = useStore.getState(); const patch = {};
  const hashes = structuredClone(useSync.getState().hashes || {});
  for (const col of COLS) {
    const ups = changes.cols?.[col] || []; const tomb = changes.tomb?.[col] || [];
    if (!ups.length && !tomb.length) continue;
    const hc = (hashes[col] ||= {});
    const map = new Map((st[col] || []).map(r => [r.id, r]));
    for (const r of ups) { if (dirty.has(col + '|' + r.id)) continue; map.set(r.id, r); hc[r.id] = h(r); }
    for (const id of tomb) { if (dirty.has(col + '|' + id)) continue; map.delete(id); delete hc[id]; }
    let arr = [...map.values()];
    // urutan: transaksi & catatan terbaru di atas
    if (['sales', 'finance', 'stockLog', 'shifts', 'activity', 'deposits', 'complaints', 'payables'].includes(col)) arr.sort((a, b) => (b.date || b.openAt || 0) - (a.date || a.openAt || 0));
    patch[col] = arr;
  }
  const s = changes.singles || {};
  if (s.settings) {
    const local = Object.fromEntries(Object.entries(st.settings).filter(([k]) => LOCAL_SETTINGS.has(k)));
    patch.settings = { ...st.settings, ...s.settings, ...local };
    hashes._s ||= {}; for (const [k, v] of Object.entries(s.settings)) if (!LOCAL_SETTINGS.has(k)) hashes._s[k] = h(v);
  }
  for (const k of SINGLES) if (k in s) {
    const v = k === 'counter' ? Math.max(st.counter || 0, s.counter || 0) : s[k];
    patch[k] = v; (hashes._single ||= {})[k] = h(v);
    if (k === 'logo' || k === 'qris') storage.set(k, v);
  }
  if (Object.keys(patch).length) useStore.setState(patch);
  return hashes;
}

let running = null;
export function syncNow({ quiet = false } = {}) {
  if (running) return running;
  running = (async () => {
    const meta = useSync.getState(); if (!meta.store) return { ok: false };
    useSync.setState({ busy: true, error: quiet ? meta.error : '' });
    try {
      let rounds = 0; let got = 0; let sentN = 0;
      while (rounds++ < 40) {
        const d = diff();
        // potong kiriman besar (misal pertama kali) jadi beberapa permintaan
        let ups = d.ups, more = false;
        if (JSON.stringify(d.ups).length > CHUNK) {
          ups = {}; let size = 0;
          outer: for (const [col, recs] of Object.entries(d.ups)) for (const r of recs) { const z = JSON.stringify(r).length; if (size + z > CHUNK && size > 0) { more = true; break outer; } (ups[col] ||= []).push(r); size += z; }
        }
        const pushedHashes = {}; for (const [col, recs] of Object.entries(ups)) pushedHashes[col] = Object.fromEntries(recs.map(r => [r.id, h(r)]));
        const body = { store: meta.store, key: meta.key, since: useSync.getState().since || 0, ups, dels: more ? {} : d.dels, singles: more ? {} : d.singles, device: meta.device, role: useStore.getState().settings.role };
        const res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Server error ${res.status}`);
        // tandai yang terkirim
        const hashes = structuredClone(useSync.getState().hashes || {});
        for (const [col, m] of Object.entries(pushedHashes)) Object.assign((hashes[col] ||= {}), m);
        if (!more) {
          for (const [col, ids] of Object.entries(d.dels)) ids.forEach(id => { if (hashes[col]) delete hashes[col][id]; });
          if (d.singles.settings) { hashes._s ||= {}; for (const [k, v] of Object.entries(d.singles.settings)) hashes._s[k] = h(v); }
          for (const k of SINGLES) if (k in d.singles) (hashes._single ||= {})[k] = h(d.singles[k]);
        }
        useSync.setState({ hashes });
        // apa saja yang berubah di HP ini selama permintaan berjalan → jangan ditimpa
        const after = diff(); const dirty = new Set();
        for (const [col, recs] of Object.entries(after.ups)) recs.forEach(r => dirty.add(col + '|' + r.id));
        for (const [col, ids] of Object.entries(after.dels)) ids.forEach(id => dirty.add(col + '|' + id));
        const ch = data.changes || {}; got += Object.values(ch.cols || {}).reduce((a, l) => a + l.length, 0) + Object.values(ch.tomb || {}).reduce((a, l) => a + l.length, 0);
        sentN += d.n;
        useSync.setState({ hashes: applyRemote(ch, dirty), since: data.t || useSync.getState().since, name: data.name || meta.name, devices: data.devices });
        saveMeta();
        if (!more) break;
      }
      useSync.setState({ busy: false, error: '', last: Date.now(), pending: 0 }); saveMeta();
      return { ok: true, sent: sentN, got };
    } catch (e) {
      const msg = navigator.onLine === false ? 'Tidak ada internet' : /failed to fetch|networkerror|load failed/i.test(e.message || '') ? 'Tidak bisa menghubungi server. Cek internet lalu coba lagi.' : e.message || 'Gagal sinkron';
      useSync.setState({ busy: false, error: msg });
      return { ok: false, error: msg };
    } finally { running = null; }
  })();
  return running;
}

// buat toko baru di HP ini (biasanya HP kasir) lalu kirim semua data
export async function createStore() {
  let res;
  try { res = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'create', name: useStore.getState().settings.storeName }) }); }
  catch { throw new Error(navigator.onLine === false ? 'Tidak ada internet' : 'Tidak bisa menghubungi server. Cek internet lalu coba lagi.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Gagal membuat toko');
  useSync.setState({ store: data.store, key: data.key, since: 0, hashes: {}, device: deviceName(), name: useStore.getState().settings.storeName }); saveMeta();
  return syncNow();
}

// sambungkan HP ini ke toko yang sudah ada. replace = data di HP ini diganti data toko
export async function joinStore(pairCode, { replace = true } = {}) {
  const { store, key } = parsePair(pairCode);
  if (!store) throw new Error('Kode sambung tidak valid');
  if (replace) {
    const st = useStore.getState();
    const blank = Object.fromEntries(COLS.map(c => [c, []]));
    useStore.setState({ ...blank, counter: 0, queue: { day: 0, n: 0 }, shift: null, held: [], settings: { ...st.settings } });
  }
  useSync.setState({ store, key, since: 0, hashes: replace ? emptyHashesFor() : {}, device: deviceName() });
  const r = await syncNow();
  if (!r.ok) { useSync.setState({ store: null, key: null }); saveMeta(); throw new Error(r.error); }
  useStore.setState(s => ({ settings: { ...s.settings, onboarded: true } }));
  saveMeta(); return r;
}
// saat mengganti data: anggap semua pengaturan lokal "sudah terkirim" supaya tidak menimpa pengaturan toko
function emptyHashesFor() {
  const st = useStore.getState(); const ss = sharedSettings(st.settings);
  return { _s: Object.fromEntries(Object.entries(ss).map(([k, v]) => [k, h(v)])), _single: Object.fromEntries(SINGLES.map(k => [k, h(st[k] ?? null)])) };
}
export function unlink() { useSync.setState({ store: null, key: null, since: 0, hashes: {}, last: 0, error: '' }); saveMeta(); }

export const pairCode = () => { const { store, key } = useSync.getState(); return store ? `${store}-${key}` : ''; };
export function parsePair(s) {
  const t = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return t.length === 24 ? { store: t.slice(0, 8), key: t.slice(8) } : {};
}
const fmtPair = (store, key) => `${store}-${key.slice(0, 4)}-${key.slice(4, 8)}-${key.slice(8, 12)}-${key.slice(12)}`;
export const prettyPair = () => { const { store, key } = useSync.getState(); return store ? fmtPair(store, key) : ''; };
function deviceName() {
  const r = useStore.getState().settings.role || 'full';
  return `${r === 'owner' ? 'Owner' : r === 'kasir' ? 'Kasir' : 'HP'}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

// sinkron otomatis: saat dibuka, berkala, saat aplikasi ditutup / ke latar belakang
export function startAutoSync() {
  if (startAutoSync.on) return; startAutoSync.on = true;
  const role = () => useStore.getState().settings.role || 'full';
  const sinceLast = () => Date.now() - (useSync.getState().last || 0);
  // Kuota gratis Vercel Blob: ±2.000 tulis & 10.000 baca per bulan.
  // - ambil data (baca) murah → semua HP cek tiap 5 menit selama aplikasi terbuka
  // - kirim (tulis): owner jarang mengubah → dikirim 15 detik setelah berhenti mengubah;
  //   kasir sering berubah (tiap nota) → dikumpulkan, dikirim paling cepat tiap 10 menit
  setTimeout(() => linked() && syncNow({ quiet: true }), 1500);
  setInterval(() => {
    if (!linked() || document.hidden) return;
    const p = diff().n; useSync.setState({ pending: p });
    if (p && role() === 'kasir' && sinceLast() < 10 * 60e3) return; // tunggu jatah kirim berikutnya
    if (p || sinceLast() >= 5 * 60e3) syncNow({ quiet: true });
  }, 60e3);
  // hitung perubahan tertunda + kirim cepat untuk owner / mode lengkap
  let t = 0, fast = 0;
  useStore.subscribe(() => {
    clearTimeout(t); t = setTimeout(() => { if (linked()) useSync.setState({ pending: diff().n }); }, 800);
    if (role() !== 'kasir') { clearTimeout(fast); fast = setTimeout(() => { if (linked() && diff().n) syncNow({ quiet: true }); }, 15e3); }
  });
  document.addEventListener('visibilitychange', () => {
    if (!linked()) return;
    // ditutup / pindah aplikasi: perubahan yang belum terkirim SELALU dikirim
    if (document.hidden) { if (diff().n) syncNow({ quiet: true }); return; }
    // dibuka lagi: ambil data terbaru (jeda 1 menit supaya tidak boros)
    if (sinceLast() > 60e3) syncNow({ quiet: true });
  });
  window.addEventListener('online', () => linked() && syncNow({ quiet: true }));
}
