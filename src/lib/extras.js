// Helpers for the v1.4 extra features: photos (IndexedDB), CSV import, WhatsApp
// templates, calculator, birthdays and the daily recap.
import { useStore, WA_DEFAULTS, fillTpl, methodName, fmtQty } from '../store.js';
import { rp, fmtDate, fmtReceiptDate, startOfDay } from './format.js';
import { computeReport } from './report.js';

// ---------- photos (IndexedDB: works in browsers and in the Android WebView) ----------
const DB = 'strukku-photos';
let dbp = null;
function idb() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore('p');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
const tx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const t = d.transaction('p', mode); const out = fn(t.objectStore('p')); t.oncomplete = () => res(out?.result ?? out); t.onerror = () => rej(t.error); }); };
export async function savePhoto(dataUrl) { const id = 'ph' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); await tx('readwrite', s => s.put(dataUrl, id)); return id; }
export async function getPhoto(id) { const d = await idb(); return new Promise(res => { const r = d.transaction('p').objectStore('p').get(id); r.onsuccess = () => res(r.result || null); r.onerror = () => res(null); }); }
export async function deletePhoto(id) { try { await tx('readwrite', s => s.delete(id)); } catch { /* ignore */ } }

// ---------- CSV ----------
export function parseCsv(text) {
  const t = String(text || '').replace(/^﻿/, '');
  const sep = (t.split('\n')[0].match(/;/g) || []).length > (t.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += ch; continue; }
    if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
const pick = (head, names) => head.findIndex(h => names.some(n => h.includes(n)));
export function customersFromCsv(text) {
  const rows = parseCsv(text); if (rows.length < 2) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  const ix = { name: pick(head, ['nama', 'name']), phone: pick(head, ['hp', 'telp', 'phone', 'wa', 'whatsapp']), address: pick(head, ['alamat', 'address']), group: pick(head, ['grup', 'group', 'kelompok']), birthday: pick(head, ['ulang', 'lahir', 'birth']), note: pick(head, ['catatan', 'note', 'ket']) };
  if (ix.name < 0) ix.name = 0;
  return rows.slice(1).map(r => {
    const g = k => (ix[k] >= 0 ? String(r[ix[k]] || '').trim() : '');
    return { name: g('name'), phone: g('phone'), address: g('address'), group: g('group'), birthday: normBirthday(g('birthday')), note: g('note') };
  }).filter(r => r.name);
}
// accepts 2000-05-17, 17/05/2000, 17-05, 17/5 → "MM-DD" (or "YYYY-MM-DD")
export function normBirthday(v) {
  const s = String(v || '').trim(); if (!s) return '';
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/); if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?$/); if (m) { const y = m[3] ? (m[3].length === 2 ? '19' + m[3] : m[3]) : ''; return `${y ? y + '-' : ''}${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  return '';
}
export function daysToBirthday(b, now = Date.now()) {
  if (!b) return null;
  const parts = b.split('-'); const mm = Number(parts[parts.length - 2]); const dd = Number(parts[parts.length - 1]);
  if (!mm || !dd) return null;
  const today = new Date(startOfDay(now)); let next = new Date(today.getFullYear(), mm - 1, dd);
  if (next < today) next = new Date(today.getFullYear() + 1, mm - 1, dd);
  return Math.round((next - today) / 864e5);
}
export const fmtBirthday = b => { if (!b) return ''; const p = b.split('-'); const BL = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']; return `${Number(p[p.length - 1])} ${BL[Number(p[p.length - 2]) - 1] || ''}`; };

// ---------- WhatsApp templates ----------
const paidOf = s => (s.payments || []).reduce((a, p) => a + p.amount, 0);
export function saleVars(sale, s) {
  const left = sale.status === 'debt' ? sale.total - paidOf(sale) : 0;
  return {
    nama: sale.customer || 'Kak', toko: s.storeName, no: sale.no, total: rp(sale.total), sisa: rp(left),
    jenis: s.bizType === 'laundry' ? 'cucian' : 'pesanan',
    bayar: sale.status === 'debt' ? `Sisa pembayaran ${rp(left)}.` : `Total ${rp(sale.total)} sudah lunas.`,
    rak: sale.rack ? `Ada di rak ${sale.rack}.` : '',
    selesai: sale.due ? `Estimasi selesai ${fmtReceiptDate(sale.due)}.` : '',
    tanggal: fmtDate(sale.date), alamat: s.address || ''
  };
}
export const waReady = (sale, s) => fillTpl(s.waReadyTpl || WA_DEFAULTS.ready, saleVars(sale, s));
export const waNota = (sale, s) => fillTpl(s.waNotaTpl || WA_DEFAULTS.nota, saleVars(sale, s));

// ---------- calculator ----------
export function evalCalc(expr) {
  const src = String(expr || '').replace(/×/g, '*').replace(/÷/g, '/').replace(/,/g, '.').replace(/\s+/g, '');
  if (!src || /[^0-9.+\-*/()%]/.test(src)) return null;
  let i = 0;
  const peek = () => src[i];
  const num = () => { let st = i; while (/[0-9.]/.test(src[i] || '')) i++; const v = parseFloat(src.slice(st, i)); if (Number.isNaN(v)) throw 0; if (src[i] === '%') { i++; return v / 100; } return v; };
  const factor = () => { if (peek() === '-') { i++; return -factor(); } if (peek() === '(') { i++; const v = expr_(); if (src[i] === ')') i++; return v; } return num(); };
  const term = () => { let v = factor(); while (peek() === '*' || peek() === '/') { const o = src[i++]; const r = factor(); v = o === '*' ? v * r : v / r; } return v; };
  const expr_ = () => { let v = term(); while (peek() === '+' || peek() === '-') { const o = src[i++]; const r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = expr_(); return i === src.length && Number.isFinite(v) ? Math.round(v * 100) / 100 : null; } catch { return null; }
}

// ---------- daily recap ----------
export function dailyRecap(st = useStore.getState(), day = Date.now()) {
  const from = startOfDay(day), to = from + 864e5;
  const r = computeReport(st, from, to, 'hari ini');
  const s = st.settings;
  const lines = [
    `*Rekap ${s.storeName}*`, fmtDate(from), '',
    `Transaksi: ${r.count}`, `Penjualan: ${rp(r.omzet)}`, `Laba kotor: ${rp(r.gross)}`, `Pengeluaran: ${rp(r.out)}`, `Laba bersih: ${rp(r.net)}`
  ];
  if (r.methods.length) { lines.push('', '*Per metode bayar*'); r.methods.forEach(m => lines.push(`- ${m.name}: ${rp(m.amount)}`)); }
  if (r.top.length) { lines.push('', '*Terlaris*'); r.top.slice(0, 5).forEach((p, i) => lines.push(`${i + 1}. ${p.name} (${fmtQty(p.qty, p.unit)})`)); }
  const open = st.sales.filter(x => x.work && x.work !== 'done' && x.status !== 'void');
  if (s.trackOrders && open.length) lines.push('', `Pesanan belum diambil: ${open.length}`);
  if (r.debtOpen) lines.push(`Kasbon belum lunas: ${rp(r.debtOpen)}`);
  return lines.join('\n');
}
export { methodName };
