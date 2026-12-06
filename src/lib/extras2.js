// v1.5 helpers: terbilang + suara, konfeti, tema warna, layar penuh, daftar harga.
import { Capacitor } from '@capacitor/core';
import { StatusBar } from '@capacitor/status-bar';
import { useStore, fmtQty } from '../store.js';
import { rp } from './format.js';

// ---------- angka → kata (Bahasa Indonesia) ----------
const SAT = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
export function terbilang(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n < 12) return SAT[n];
  if (n < 20) return terbilang(n - 10) + ' belas';
  if (n < 100) return (terbilang(Math.floor(n / 10)) + ' puluh ' + terbilang(n % 10)).trim();
  if (n < 200) return ('seratus ' + terbilang(n - 100)).trim();
  if (n < 1000) return (terbilang(Math.floor(n / 100)) + ' ratus ' + terbilang(n % 100)).trim();
  if (n < 2000) return ('seribu ' + terbilang(n - 1000)).trim();
  if (n < 1e6) return (terbilang(Math.floor(n / 1000)) + ' ribu ' + terbilang(n % 1000)).trim();
  if (n < 1e9) return (terbilang(Math.floor(n / 1e6)) + ' juta ' + terbilang(n % 1e6)).trim();
  return (terbilang(Math.floor(n / 1e9)) + ' miliar ' + terbilang(n % 1e9)).trim();
}
export const rupiahWords = n => (n ? terbilang(n) + ' rupiah' : 'nol rupiah');

export function speak(text) {
  try {
    const synth = window.speechSynthesis; if (!synth) return false;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = 'id-ID'; u.rate = 1; u.pitch = 1.05;
    const v = synth.getVoices().find(x => /^id/i.test(x.lang)); if (v) u.voice = v;
    synth.speak(u); return true;
  } catch { return false; }
}
export function speakSale(sale) {
  const parts = [`Total ${rupiahWords(sale.total)}.`];
  if (sale.method === 'cash' && sale.change > 0) parts.push(`Kembalian ${rupiahWords(sale.change)}.`);
  if (sale.status === 'debt') parts.push('Dicatat bayar nanti.');
  parts.push('Terima kasih.');
  return speak(parts.join(' '));
}

// ---------- konfeti ----------
export function confetti(ms = 2600) {
  const c = document.createElement('canvas');
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: 999 });
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr; document.body.appendChild(c);
  const x = c.getContext('2d'); x.scale(dpr, dpr);
  const colors = ['#F2A93B', '#17A34A', '#2F6FDB', '#D9488F', '#8E5BD8', '#0E7C66', '#DC4B3E'];
  const P = Array.from({ length: 150 }, () => ({ x: innerWidth / 2 + (Math.random() - 0.5) * 80, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4, c: colors[Math.floor(Math.random() * colors.length)] }));
  const t0 = performance.now();
  const tick = t => {
    const dt = t - t0; x.clearRect(0, 0, innerWidth, innerHeight);
    for (const p of P) { p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.globalAlpha = Math.max(0, 1 - dt / ms); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }
    if (dt < ms) requestAnimationFrame(tick); else c.remove();
  };
  requestAnimationFrame(tick);
}

// ---------- tema warna ----------
export const BRANDS = {
  green: { name: 'Hijau', l: ['#0E7C66', '#12957A', '#095A4A', '#DDF1EB'], d: ['#34C3A2', '#2BB094', '#1E8F76', '#173A32', '#06231C'] },
  blue: { name: 'Biru', l: ['#2563EB', '#3B82F6', '#1D4ED8', '#DFE9FD'], d: ['#60A5FA', '#3B82F6', '#2563EB', '#18284A', '#071A3A'] },
  purple: { name: 'Ungu', l: ['#7C3AED', '#8B5CF6', '#5B21B6', '#EDE5FD'], d: ['#A78BFA', '#8B5CF6', '#7C3AED', '#2A1F47', '#170B33'] },
  pink: { name: 'Pink', l: ['#DB2777', '#EC4899', '#9D174D', '#FBE3EF'], d: ['#F472B6', '#EC4899', '#DB2777', '#47182F', '#3A0A20'] },
  orange: { name: 'Oranye', l: ['#EA580C', '#F97316', '#C2410C', '#FDE8DA'], d: ['#FB923C', '#F97316', '#EA580C', '#47261A', '#3A1505'] },
  teal: { name: 'Toska', l: ['#0891B2', '#06B6D4', '#0E7490', '#DBF3F8'], d: ['#22D3EE', '#06B6D4', '#0891B2', '#123A44', '#04262E'] },
  black: { name: 'Hitam', l: ['#27272A', '#3F3F46', '#18181B', '#E7E7E9'], d: ['#E4E4E7', '#D4D4D8', '#A1A1AA', '#2E2E33', '#111113'] }
};
export function applyBrand(brand, dark) {
  const b = BRANDS[brand] || BRANDS.green; const r = document.documentElement.style;
  if (brand === 'green' || !BRANDS[brand]) { ['--primary', '--primary-2', '--primary-dark', '--primary-soft', '--on-primary'].forEach(k => r.removeProperty(k)); return; }
  const v = dark ? b.d : b.l;
  r.setProperty('--primary', v[0]); r.setProperty('--primary-2', v[1]); r.setProperty('--primary-dark', v[2]); r.setProperty('--primary-soft', v[3]);
  r.setProperty('--on-primary', dark ? v[4] : '#FFFFFF');
}

// ---------- layar penuh ----------
export async function setFullscreen(on) {
  if (Capacitor.isNativePlatform()) { try { if (on) await StatusBar.hide(); else await StatusBar.show(); } catch { /* */ } return true; }
  try {
    if (on && !document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' });
    if (!on && document.fullscreenElement) await document.exitFullscreen?.();
    return true;
  } catch { return false; }
}

// ---------- daftar harga ----------
export function priceListText(st = useStore.getState()) {
  const s = st.settings;
  const lines = [`*Daftar Harga ${s.storeName}*`];
  if (s.address) lines.push(s.address);
  const groups = [...st.categories.map(c => ({ id: c.id, name: c.name })), { id: null, name: 'Lainnya' }];
  for (const g of groups) {
    const ps = st.products.filter(p => !p.hidden && (g.id ? p.catId === g.id : !st.categories.some(c => c.id === p.catId)));
    if (!ps.length) continue;
    lines.push('', `*${g.name}*`);
    ps.forEach(p => lines.push(`- ${p.name}: ${rp(p.price)}${p.unit && p.unit !== 'pcs' ? '/' + p.unit : ''}${p.minQty ? ` (min ${fmtQty(p.minQty, p.unit)})` : ''}`));
  }
  if (s.phone) lines.push('', `Info & pesan: ${s.phone}`);
  return lines.join('\n');
}
