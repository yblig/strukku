// App state (zustand) persisted to device storage.
import { create } from 'zustand';
import { storage } from './lib/storage.js';
import { uid } from './lib/format.js';

export const SCHEMA = 1;

export const DEFAULT_SETTINGS = {
  storeName: 'Toko Saya',
  address: '',
  phone: '',
  header: '',
  footer: 'Terima kasih atas kunjungan Anda\nBarang yang sudah dibeli tidak dapat dikembalikan',
  showLogo: true,
  logoWidth: 60,
  logoMode: 'sharp',
  logoDark: 50,
  paper: 58,
  prefix: 'INV',
  taxPct: 0,
  servicePct: 0,
  cashier: '',
  showCashier: true,
  showCustomer: true,
  showQr: false,
  qrText: '',
  qrLabel: 'Scan untuk info & promo',
  copies: 1,
  autoCut: true,
  feedLines: 3,
  autoPrint: false,
  theme: 'system',
  bigText: false,
  sound: true,
  haptics: true,
  autoConnect: true,
  printerAddress: null,
  printerName: null,
  lowStock: 5,
  pin: null,
  pinQ: '',
  pinA: null,
  lock: { finance: true, reports: true, settings: false, void: true, app: false, history: true },
  onboarded: false,
  quickCash: [10000, 20000, 50000, 100000],
  bizType: 'food',
  trackOrders: false,
  dueDays: 2,
  rounding: 0,
  queueNo: false,
  showSaved: true,
  receiptStyle: 'auto',
  showSign: true,
  dailyTarget: 0,
  cashiers: [],
  lastBackup: 0,
  extraLabel: 'Ongkos kirim',
  // ---- fitur tambahan v1.4 ----
  pointsOn: false, pointEvery: 10000, pointValue: 100,
  expressPct: 50,
  parfums: ['Lavender', 'Sakura', 'Downy Biru', 'Bunga Segar', 'Tanpa pewangi'],
  staleDays: 3,
  bankInfo: '', bankOnReceipt: true, stampOn: true,
  waReadyTpl: '', waNotaTpl: '', ownerPhone: '',
  custGroups: ['Member', 'Langganan', 'Hotel / Kos', 'Kantor'],
  budgets: {},
  shortcuts: true,
  // ---- v1.5 ----
  numFormat: 'date', numDigits: 4,
  brand: 'green', tts: false, confetti: true, fullscreen: false, compactReceipt: false, scanBtn: 'auto', groupDisc: {}, lostDays: 30
};

export const WA_DEFAULTS = {
  ready: 'Halo {nama}, {jenis} Anda di {toko} ({no}) sudah selesai dan siap diambil. {bayar}{rak} Terima kasih 🙏',
  nota: 'Halo {nama}, terima kasih sudah berbelanja di {toko}. No. nota {no}, total {total}. {selesai}'
};
export function fillTpl(tpl, vars) { return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : '')).replace(/[ \t]{2,}/g, ' ').trim(); }

// ---------- business types & units ----------
export const UNITS = [
  { id: 'pcs', name: 'pcs' }, { id: 'porsi', name: 'porsi' }, { id: 'kg', name: 'kg', dec: true }, { id: 'gram', name: 'gram' },
  { id: 'liter', name: 'liter', dec: true }, { id: 'meter', name: 'meter', dec: true }, { id: 'pasang', name: 'pasang' },
  { id: 'set', name: 'set' }, { id: 'lembar', name: 'lembar' }, { id: 'bungkus', name: 'bungkus' }, { id: 'jam', name: 'jam', dec: true }
];
export const isDec = u => !!UNITS.find(x => x.id === u)?.dec;
export const fmtQty = (q, unit) => {
  const n = Math.round((Number(q) || 0) * 100) / 100;
  const t = String(n).replace('.', ',');
  return unit && unit !== 'pcs' ? `${t} ${unit}` : t;
};

export const BIZ_TYPES = [
  { id: 'food', name: 'Makanan & Minuman', emoji: '🍛', desc: 'Warung, kafe, katering, jajanan', item: 'Menu' },
  { id: 'laundry', name: 'Laundry', emoji: '🧺', desc: 'Kiloan, satuan, setrika, sepatu', item: 'Layanan', track: true, prefix: 'LDR' },
  { id: 'retail', name: 'Toko / Kelontong', emoji: '🛒', desc: 'Sembako, minimarket, toko pakaian', item: 'Barang' },
  { id: 'service', name: 'Jasa', emoji: '🛠️', desc: 'Servis, potong rambut, jahit, cetak', item: 'Jasa', track: true },
  { id: 'other', name: 'Usaha lainnya', emoji: '🏪', desc: 'Atur sendiri sesuai usaha Anda', item: 'Produk' }
];
export const bizOf = id => BIZ_TYPES.find(b => b.id === id) || BIZ_TYPES[0];
export const WORK = [
  { id: 'process', name: 'Diproses', color: 'var(--info)', bg: 'var(--info-soft)' },
  { id: 'ready', name: 'Siap diambil', color: 'var(--income)', bg: 'var(--income-soft)' },
  { id: 'done', name: 'Sudah diambil', color: 'var(--muted)', bg: 'var(--bg2)' }
];

export const COLORS = ['#0E7C66', '#2F6FDB', '#DC4B3E', '#F2A93B', '#8E5BD8', '#D9488F', '#1FA3B5', '#6B8E23', '#B5651D', '#5B6770'];

export const EXPENSE_CATS = [
  { id: 'bahan', name: 'Belanja Bahan', emoji: '🛒' },
  { id: 'gaji', name: 'Gaji Karyawan', emoji: '👥' },
  { id: 'listrik', name: 'Listrik & Air', emoji: '💡' },
  { id: 'sewa', name: 'Sewa Tempat', emoji: '🏠' },
  { id: 'transport', name: 'Transport & Bensin', emoji: '🛵' },
  { id: 'gas', name: 'Gas & Bahan Bakar', emoji: '🔥' },
  { id: 'peralatan', name: 'Peralatan', emoji: '🔧' },
  { id: 'pulsa', name: 'Pulsa & Internet', emoji: '📶' },
  { id: 'kemasan', name: 'Kemasan & Plastik', emoji: '📦' },
  { id: 'lain', name: 'Lainnya', emoji: '📝' }
];
export const INCOME_CATS = [
  { id: 'modal', name: 'Tambah Modal', emoji: '💼' },
  { id: 'pesanan', name: 'Pesanan / Katering', emoji: '🍱' },
  { id: 'jasa', name: 'Jasa', emoji: '🛠️' },
  { id: 'piutang', name: 'Pelunasan Utang', emoji: '🤝' },
  { id: 'titipan', name: 'Titipan / Konsinyasi', emoji: '🧺' },
  { id: 'lain', name: 'Lainnya', emoji: '📝' }
];
export const METHODS = [
  { id: 'cash', name: 'Tunai' },
  { id: 'qris', name: 'QRIS' },
  { id: 'transfer', name: 'Transfer' },
  { id: 'ewallet', name: 'E-Wallet' },
  { id: 'saldo', name: 'Saldo' }
];
export const methodName = id => (METHODS.find(m => m.id === id) || { name: id === 'debt' ? (useStore.getState().settings.trackOrders ? 'Bayar nanti' : 'Kasbon') : id }).name;

export function sampleData(type = 'food') {
  const P = (name, price, cost, catId, emoji, stock = null, unit = 'pcs') => ({ id: uid(), name, price, cost, catId, emoji, stock, unit, sold: 0, fav: false, created: Date.now() });
  if (type === 'laundry') {
    // harga satuan per potong, seperti nota laundry pada umumnya
    const cats = [{ id: 'l1', name: 'Baju', color: '#2F6FDB' }, { id: 'l2', name: 'Celana', color: '#0E7C66' }, { id: 'l3', name: 'Setrika', color: '#DC4B3E' }, { id: 'l5', name: 'Besar & Khusus', color: '#8E5BD8' }, { id: 'l4', name: 'Tambahan', color: '#5B6770' }];
    return { categories: cats, products: [
      P('T. Shirt/Polo Shirt', 1000, 350, 'l1', '👕'),
      P('T. Shirt Panjang/Kemeja', 1500, 500, 'l1', '👔'),
      P('Celana Panjang Biasa', 1500, 500, 'l2', '👖'),
      P('Celana Pendek Jeans', 1500, 500, 'l2', '🩳'),
      P('Celana Panjang Jeans', 2000, 700, 'l2', '👖'),
      P('Celana Pendek Biasa', 1000, 350, 'l2', '🩳'),
      P('Setrika Saja', 500, 150, 'l3', '♨️'),
      P('Bed Cover', 25000, 8000, 'l5', '🛏️'),
      P('Selimut', 15000, 5000, 'l5', '🧣'),
      P('Sprei Set', 15000, 5000, 'l5', '🛌', null, 'set'),
      P('Jas / Blazer', 20000, 6000, 'l5', '🧥'),
      P('Gorden', 10000, 3000, 'l5', '🪟', null, 'kg'),
      P('Cuci Sepatu', 25000, 6000, 'l5', '👟', null, 'pasang'),
      P('Boneka', 15000, 4000, 'l5', '🧸'),
      P('Pewangi Ekstra', 2000, 500, 'l4', '🌸'),
      P('Plastik / Hanger', 1000, 500, 'l4', '🛍️')
    ] };
  }
  if (type === 'retail') {
    const cats = [{ id: 'r1', name: 'Sembako', color: '#B5651D' }, { id: 'r2', name: 'Minuman', color: '#2F6FDB' }, { id: 'r3', name: 'Kebutuhan Rumah', color: '#8E5BD8' }, { id: 'r4', name: 'Jajanan', color: '#F2A93B' }];
    return { categories: cats, products: [
      P('Beras', 14000, 12000, 'r1', '🍚', 50, 'kg'), P('Gula Pasir', 17000, 15000, 'r1', '🧂', 20, 'kg'), P('Minyak Goreng 1L', 18000, 16000, 'r1', '🫗', 24),
      P('Telur', 30000, 27000, 'r1', '🥚', 15, 'kg'), P('Mie Instan', 3500, 2800, 'r1', '🍜', 80), P('Air Mineral 600ml', 4000, 2700, 'r2', '💧', 48),
      P('Teh Botol', 5000, 3800, 'r2', '🧃', 24), P('Kopi Sachet', 2000, 1400, 'r2', '☕', 60), P('Sabun Mandi', 4500, 3500, 'r3', '🧼', 20),
      P('Deterjen', 6000, 4800, 'r3', '🫧', 20), P('Tisu', 10000, 8000, 'r3', '🧻', 10), P('Gas LPG 3 kg', 22000, 19000, 'r3', '🔥', 6), P('Wafer', 2000, 1400, 'r4', '🍫', 40)
    ] };
  }
  if (type === 'service') {
    const cats = [{ id: 's1', name: 'Layanan', color: '#0E7C66' }, { id: 's2', name: 'Suku Cadang', color: '#5B6770' }];
    return { categories: cats, products: [
      P('Jasa Servis Ringan', 50000, 0, 's1', '🛠️'), P('Jasa Servis Berat', 150000, 0, 's1', '🔧'), P('Potong Rambut', 25000, 0, 's1', '💈'),
      P('Jahit / Permak', 20000, 3000, 's1', '🧵'), P('Cetak / Print', 1000, 300, 's1', '🖨️', null, 'lembar'), P('Fotokopi', 300, 100, 's1', '📄', null, 'lembar'),
      P('Ongkos Kerja', 50000, 0, 's1', '⏱️', null, 'jam'), P('Sparepart', 35000, 25000, 's2', '⚙️', 10)
    ] };
  }
  const cats = [
    { id: 'c1', name: 'Makanan', color: '#DC4B3E' },
    { id: 'c2', name: 'Minuman', color: '#2F6FDB' },
    { id: 'c3', name: 'Camilan', color: '#F2A93B' },
    { id: 'c4', name: 'Lainnya', color: '#5B6770' }
  ];
  const products = [
    P('Nasi Goreng Spesial', 18000, 10000, 'c1', '🍛'),
    P('Mie Goreng', 15000, 8000, 'c1', '🍜'),
    P('Ayam Geprek', 17000, 10000, 'c1', '🍗'),
    P('Nasi Uduk', 12000, 6500, 'c1', '🍚'),
    P('Soto Ayam', 15000, 8500, 'c1', '🥣'),
    P('Es Teh Manis', 4000, 1200, 'c2', '🧋'),
    P('Es Jeruk', 6000, 2500, 'c2', '🍊'),
    P('Kopi Susu', 8000, 3500, 'c2', '☕'),
    P('Air Mineral', 4000, 2500, 'c2', '💧', 24),
    P('Pisang Goreng', 2000, 800, 'c3', '🍌', 30),
    P('Keripik Singkong', 5000, 3000, 'c3', '🥔', 4),
    P('Kerupuk', 1000, 500, 'c3', '🍘', 50),
    P('Bungkus / Kemasan', 1000, 500, 'c4', '🥡')
  ];
  return { categories: cats, products };
}

const emptyCart = () => ({ items: [], discType: 'pct', discVal: 0, customer: '', customerId: null, phone: '', address: '', note: '', heldId: null, due: null, extra: 0, voucher: '', pointsUsed: 0, express: false, pcs: 0, parfum: '', delivery: false, photos: [], dueManual: false });

const blank = () => ({
  v: SCHEMA,
  settings: { ...DEFAULT_SETTINGS },
  categories: [],
  products: [],
  sales: [],
  finance: [],
  customers: [],
  held: [],
  counter: 0,
  stockLog: [],
  shifts: [],
  shift: null,
  queue: { day: 0, n: 0 },
  vouchers: [], payables: [], bills: [], todos: [], activity: [], deposits: [], promos: [], pickups: [], complaints: [],
  cart: emptyCart()
});

const EXTRA_KEYS = ['vouchers', 'payables', 'bills', 'todos', 'activity', 'deposits', 'promos', 'pickups', 'complaints'];

// promo otomatis: { name, type: 'pct'|'rp', value, days: [0..6], from: jam, to: jam, min, active }
export function activePromo(st, subtotal, now = Date.now()) {
  const d = new Date(now); const day = d.getDay(); const h = d.getHours() + d.getMinutes() / 60;
  let best = null;
  for (const p of st.promos || []) {
    if (p.active === false) continue;
    if (p.days?.length && !p.days.includes(day)) continue;
    const from = Number(p.from ?? 0), to = Number(p.to ?? 24);
    if (!(from <= to ? h >= from && h < to : h >= from || h < to)) continue;
    if (p.min && subtotal < p.min) continue;
    const amt = p.type === 'pct' ? Math.round(subtotal * p.value / 100) : Number(p.value) || 0;
    if (!best || amt > best.amt) best = { p, amt };
  }
  return best;
}

// voucher: { code, type: 'pct'|'rp', value, min, until, maxUses, used, active }
export function checkVoucher(st, code, subtotal) {
  const c = String(code || '').trim().toUpperCase(); if (!c) return { ok: false, err: '' };
  const v = (st.vouchers || []).find(x => x.code.toUpperCase() === c);
  if (!v || v.active === false) return { ok: false, err: 'Kode voucher tidak ditemukan' };
  if (v.until && Date.now() > v.until) return { ok: false, err: 'Voucher sudah kedaluwarsa' };
  if (v.maxUses && (v.used || 0) >= v.maxUses) return { ok: false, err: 'Kuota voucher sudah habis' };
  if (v.min && subtotal < v.min) return { ok: false, err: `Minimal belanja Rp${v.min.toLocaleString('id-ID')}`, v };
  return { ok: true, v };
}

// Effective unit price: wholesale (grosir) price kicks in at the minimum quantity
export const unitPrice = i => (i.wsMin && i.wsPrice && !i.priceEdited && i.qty >= i.wsMin ? i.wsPrice : i.price);

export function calcCart(cart, s) {
  const lines = cart.items.map(i => {
    const price = unitPrice(i);
    const charge = i.minQty && i.qty > 0 && i.qty < i.minQty ? i.minQty : i.qty; // minimal order
    return { ...i, basePrice: i.price, price, grosir: price !== i.price, charge, minApplied: charge !== i.qty, total: Math.max(0, Math.round(price * charge) - (i.disc || 0)) };
  });
  const subtotal = lines.reduce((a, l) => a + l.total, 0);
  const qty = lines.reduce((a, l) => a + (isDec(l.unit) ? 1 : l.qty), 0); // item count (a weighed line counts once)
  let discount = cart.discType === 'pct' ? Math.round(subtotal * (Number(cart.discVal) || 0) / 100) : Number(cart.discVal) || 0;
  discount = Math.min(discount, subtotal);
  const st = useStore.getState();
  const vc = cart.voucher ? checkVoucher(st, cart.voucher, subtotal) : { ok: false, err: '' };
  let vDisc = 0;
  if (vc.ok) vDisc = Math.min(subtotal - discount, vc.v.type === 'pct' ? Math.round(subtotal * vc.v.value / 100) : vc.v.value);
  const cust = cart.customerId ? st.customers.find(x => x.id === cart.customerId) : null;
  const maxPts = s.pointsOn && cust ? Math.max(0, cust.points || 0) : 0;
  const pointsUsed = Math.min(maxPts, Math.max(0, Math.floor(Number(cart.pointsUsed) || 0)));
  const pDisc = Math.min(subtotal - discount - vDisc, pointsUsed * (Number(s.pointValue) || 0));
  const express = cart.express ? Math.round(subtotal * (Number(s.expressPct) || 0) / 100) : 0;
  const ap = cart.noPromo ? null : activePromo(st, subtotal);
  const promoDisc = ap ? Math.min(ap.amt, subtotal - discount - vDisc - pDisc) : 0;
  const after = subtotal - discount - vDisc - pDisc - promoDisc + express;
  const service = Math.round(after * (Number(s.servicePct) || 0) / 100);
  const tax = Math.round((after + service) * (Number(s.taxPct) || 0) / 100);
  const extra = Math.max(0, Number(cart.extra) || 0);
  const raw = after + service + tax + extra;
  const r = Number(s.rounding) || 0;
  const total = r ? Math.round(raw / r) * r : raw;
  const roundAdj = total - raw;
  const cost = Math.round(lines.reduce((a, l) => a + (l.cost || 0) * l.qty, 0));
  const saved = Math.round(lines.reduce((a, l) => a + (l.basePrice - l.price) * l.qty + (l.disc || 0), 0) + discount + vDisc + pDisc + promoDisc);
  return { lines, subtotal, qty, discount, service, tax, extra, roundAdj, total, cost, saved, vDisc, voucherErr: cart.voucher && !vc.ok ? vc.err : '', voucher: vc.ok ? vc.v : null, pointsUsed: pDisc ? pointsUsed : 0, pDisc, express, maxPts, promo: promoDisc ? ap.p : null, promoDisc };
}

function logPush(log, entries) {
  if (!entries.length) return log;
  return [...entries.map(e => ({ id: uid(), ...e })), ...(log || [])].slice(0, 1500);
}

export function shiftSummary(st, sh) {
  const from = sh.openAt, to = sh.closeAt || Date.now() + 1;
  const sales = st.sales.filter(x => x.date >= from && x.date < to && x.status !== 'void');
  const cashSales = sales.filter(x => x.method === 'cash').reduce((a, x) => a + x.total, 0);
  const nonCash = sales.filter(x => x.method !== 'cash' && x.method !== 'debt' && x.method !== 'saldo').reduce((a, x) => a + x.total, 0);
  let cashDebtPaid = 0;
  st.sales.forEach(x => (x.payments || []).forEach(p => { if (p.date >= from && p.date < to && (p.method || 'cash') === 'cash') cashDebtPaid += p.amount; }));
  const fin = st.finance.filter(f => f.date >= from && f.date < to);
  const otherIn = fin.filter(f => f.type === 'in').reduce((a, f) => a + f.amount, 0);
  const out = fin.filter(f => f.type === 'out').reduce((a, f) => a + f.amount, 0);
  const debtNew = sales.filter(x => x.method === 'debt').reduce((a, x) => a + x.total, 0);
  const depositIn = (st.deposits || []).filter(d => d.date >= from && d.date < to && (d.method || 'cash') === 'cash').reduce((a, d) => a + d.amount, 0);
  const expected = (sh.openCash || 0) + cashSales + cashDebtPaid + otherIn + depositIn - out;
  return { depositIn, count: sales.length, omzet: sales.reduce((a, x) => a + x.total, 0), cashSales, nonCash, cashDebtPaid, otherIn, out, debtNew, expected };
}

export function receiptNo(s, n, ts = Date.now()) {
  if (s.numFormat === 'plain') {
    // nomor polos: 0101 atau LDR-0101, berlanjut terus (tidak mulai dari 1 tiap hari)
    const num = String(n).padStart(Number(s.numDigits) || 4, '0');
    return s.prefix ? `${s.prefix.toUpperCase()}-${num}` : num;
  }
  const d = new Date(ts);
  const ymd = String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  return `${(s.prefix || 'INV').toUpperCase()}-${ymd}-${String(n).padStart(4, '0')}`;
}

function load() {
  const saved = storage.get('db', null);
  if (!saved) return blank();
  const base = blank();
  const db = { ...base, ...saved, settings: { ...base.settings, ...(saved.settings || {}), lock: { ...base.settings.lock, ...(saved.settings?.lock || {}) } } };
  db.cart = { ...emptyCart(), ...(saved.cart || {}) };
  db.v = SCHEMA;
  return db;
}

export const useStore = create((set, get) => ({
  ...blank(),
  logo: null,
  qris: null,
  hydrated: false,

  hydrate() { set({ ...load(), logo: storage.get('logo', null), qris: storage.get('qris', null), hydrated: true }); },

  // ---------- settings ----------
  setSettings(patch) { set(st => ({ settings: { ...st.settings, ...patch } })); },
  setLock(patch) { set(st => ({ settings: { ...st.settings, lock: { ...st.settings.lock, ...patch } } })); },
  setLogo(logo) { set({ logo }); storage.set('logo', logo); },

  // ---------- catalogue ----------
  saveProduct(p) {
    const old = get().products.find(x => x.id === p.id);
    if (old && p.price != null && p.price !== old.price) setTimeout(() => get().logAct('harga', `Harga ${old.name}: Rp${(old.price || 0).toLocaleString('id-ID')} → Rp${p.price.toLocaleString('id-ID')}`), 0);
    set(st => {
      const exists = st.products.some(x => x.id === p.id);
      return { products: exists ? st.products.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [...st.products, { id: uid(), sold: 0, created: Date.now(), ...p }] };
    });
  },
  deleteProduct(id) { set(st => ({ products: st.products.filter(p => p.id !== id) })); },
  restoreProduct(p) { set(st => ({ products: [...st.products, p] })); },
  adjustStock(id, delta, type = 'adjust', note = '') {
    set(st => {
      const p = st.products.find(x => x.id === id); if (!p || p.stock == null) return {};
      const after = Math.max(0, Math.round((p.stock + delta) * 100) / 100);
      return { products: st.products.map(x => (x.id === id ? { ...x, stock: after } : x)), stockLog: logPush(st.stockLog, [{ pid: id, name: p.name, unit: p.unit, delta: Math.round((after - p.stock) * 100) / 100, type, note, after, date: Date.now() }]) };
    });
  },
  // Stock in (restock). Optionally records the purchase as an expense and updates the cost price.
  restock(id, qty, { totalCost = 0, asExpense = true, updateCost = true, note = '' } = {}) {
    const st = get(); const p = st.products.find(x => x.id === id); if (!p || !qty) return;
    const after = Math.round(((p.stock ?? 0) + qty) * 100) / 100;
    const unitCost = totalCost && qty ? Math.round(totalCost / qty) : 0;
    set({
      products: st.products.map(x => (x.id === id ? { ...x, stock: after, ...(updateCost && unitCost ? { cost: unitCost } : {}) } : x)),
      stockLog: logPush(st.stockLog, [{ pid: id, name: p.name, unit: p.unit, delta: qty, type: 'in', note: note || (totalCost ? `Beli Rp${totalCost.toLocaleString('id-ID')}` : ''), after, date: Date.now() }]),
      finance: asExpense && totalCost ? [{ id: uid(), type: 'out', amount: totalCost, cat: 'bahan', note: `Stok masuk: ${p.name} ${fmtQty(qty, p.unit)}`, date: Date.now() }, ...st.finance] : st.finance
    });
  },
  // Stock count (opname): entries = [{ id, actual }]
  opname(entries) {
    const st = get(); const now = Date.now(); const logs = []; const map = new Map(entries.map(e => [e.id, e.actual]));
    const products = st.products.map(p => {
      if (!map.has(p.id) || p.stock == null) return p;
      const actual = Math.max(0, Number(map.get(p.id)) || 0); const delta = Math.round((actual - p.stock) * 100) / 100;
      if (delta) logs.push({ pid: p.id, name: p.name, unit: p.unit, delta, type: 'opname', note: 'Stok opname', after: actual, date: now });
      return { ...p, stock: actual };
    });
    set({ products, stockLog: logPush(st.stockLog, logs) });
    return logs.length;
  },
  deleteProducts(ids) { const set_ = new Set(ids); const st = get(); const removed = st.products.filter(p => set_.has(p.id)); if (removed.length) setTimeout(() => get().logAct('produk', `Hapus produk: ${removed.map(p => p.name).slice(0, 5).join(', ')}${removed.length > 5 ? ' …' : ''}`), 0); set({ products: st.products.filter(p => !set_.has(p.id)) }); return removed; },
  restoreProducts(list) { set(st => ({ products: [...st.products, ...list.filter(p => !st.products.some(x => x.id === p.id))] })); },
  bulkProducts(ids, fn) { const set_ = new Set(ids); set(st => ({ products: st.products.map(p => (set_.has(p.id) ? { ...p, ...fn(p) } : p)) })); },
  bulkStock(ids, mode, value) {
    const st = get(); const set_ = new Set(ids); const now = Date.now(); const logs = [];
    const products = st.products.map(p => {
      if (!set_.has(p.id)) return p;
      const cur = p.stock ?? 0;
      const after = Math.max(0, Math.round((mode === 'set' ? value : mode === 'add' ? cur + value : cur - value) * 100) / 100);
      const delta = Math.round((after - (p.stock ?? 0)) * 100) / 100;
      if (delta || p.stock == null) logs.push({ pid: p.id, name: p.name, unit: p.unit, delta, type: mode === 'set' ? 'opname' : mode === 'add' ? 'in' : 'adjust', note: 'Ubah stok massal', after, date: now });
      return { ...p, stock: after };
    });
    set({ products, stockLog: logPush(st.stockLog, logs) });
  },
  duplicateProduct(id) {
    const p = get().products.find(x => x.id === id); if (!p) return null;
    const copy = { ...p, id: uid(), name: p.name + ' (salinan)', sold: 0, created: Date.now() };
    set(st => ({ products: [...st.products, copy] }));
    return copy;
  },
  importProducts(rows) {
    const st = get(); let cats = [...st.categories]; let added = 0, updated = 0;
    let products = [...st.products];
    for (const r of rows) {
      if (!r.name) continue;
      let catId = null;
      if (r.category) {
        let c = cats.find(x => x.name.toLowerCase() === r.category.toLowerCase());
        if (!c) { c = { id: uid(), name: r.category, color: COLORS[cats.length % COLORS.length] }; cats = [...cats, c]; }
        catId = c.id;
      }
      const i = products.findIndex(p => (r.sku && p.sku === r.sku) || p.name.toLowerCase() === r.name.toLowerCase());
      const data = { name: r.name, price: r.price || 0, cost: r.cost || 0, ...(r.stock != null ? { stock: r.stock } : {}), ...(catId ? { catId } : {}), unit: r.unit || 'pcs', ...(r.sku ? { sku: r.sku } : {}) };
      if (i >= 0) { products[i] = { ...products[i], ...data }; updated++; }
      else { products.push({ id: uid(), sold: 0, fav: false, emoji: '', stock: null, catId: null, created: Date.now(), ...data }); added++; }
    }
    set({ products, categories: cats });
    return { added, updated };
  },
  toggleFav(id) { set(st => ({ products: st.products.map(p => (p.id === id ? { ...p, fav: !p.fav } : p)) })); },
  saveCategory(c) {
    set(st => {
      const exists = st.categories.some(x => x.id === c.id);
      return { categories: exists ? st.categories.map(x => (x.id === c.id ? { ...x, ...c } : x)) : [...st.categories, { id: uid(), ...c }] };
    });
  },
  deleteCategory(id) { set(st => ({ categories: st.categories.filter(c => c.id !== id), products: st.products.map(p => (p.catId === id ? { ...p, catId: null } : p)) })); },
  loadSample(type) { const d = sampleData(type || get().settings.bizType); set(st => ({ categories: [...st.categories, ...d.categories.filter(c => !st.categories.some(x => x.id === c.id))], products: [...st.products, ...d.products] })); },

  // ---------- cart ----------
  addToCart(p, qty = 1) {
    set(st => {
      const items = [...st.cart.items];
      const i = items.findIndex(x => x.pid === p.id && !x.custom);
      if (i >= 0) items[i] = { ...items[i], qty: Math.round((items[i].qty + qty) * 100) / 100 };
      else items.push({ key: uid(), pid: p.id, name: p.name, price: p.price, cost: p.cost || 0, qty, disc: 0, emoji: p.emoji, unit: p.unit || 'pcs', wsMin: p.wsMin || 0, wsPrice: p.wsPrice || 0, minQty: p.minQty || 0, days: p.days ?? null });
      return { cart: { ...st.cart, items } };
    });
  },
  setLineQty(pid, qty) {
    set(st => {
      const items = st.cart.items.filter(x => !(x.pid === pid && !x.custom && qty <= 0)).map(x => (x.pid === pid && !x.custom ? { ...x, qty } : x));
      return { cart: { ...st.cart, items } };
    });
  },
  addManual(name, price, qty = 1, unit = 'pcs') {
    set(st => ({ cart: { ...st.cart, items: [...st.cart.items, { key: uid(), pid: null, custom: true, name, price, cost: 0, qty, disc: 0, emoji: '✏️', unit }] } }));
  },
  setQty(key, qty) {
    set(st => ({ cart: { ...st.cart, items: qty <= 0 ? st.cart.items.filter(i => i.key !== key) : st.cart.items.map(i => (i.key === key ? { ...i, qty } : i)) } }));
  },
  updateLine(key, patch) { set(st => ({ cart: { ...st.cart, items: st.cart.items.map(i => (i.key === key ? { ...i, ...patch } : i)) } })); },
  removeLine(key) { set(st => ({ cart: { ...st.cart, items: st.cart.items.filter(i => i.key !== key) } })); },
  setCart(patch) { set(st => ({ cart: { ...st.cart, ...patch } })); },
  clearCart() { set({ cart: emptyCart() }); },

  holdCart(label) {
    const st = get();
    if (!st.cart.items.length) return;
    const h = { id: st.cart.heldId || uid(), date: Date.now(), label: label || st.cart.customer || `Pesanan ${st.held.length + 1}`, cart: { ...st.cart, heldId: null } };
    set({ held: [h, ...st.held.filter(x => x.id !== h.id)], cart: emptyCart() });
  },
  resumeHeld(id) {
    const st = get(); const h = st.held.find(x => x.id === id); if (!h) return;
    let held = st.held.filter(x => x.id !== id);
    if (st.cart.items.length) held = [{ id: uid(), date: Date.now(), label: st.cart.customer || 'Pesanan ditahan', cart: st.cart }, ...held];
    set({ cart: { ...emptyCart(), ...h.cart, heldId: null }, held });
  },
  deleteHeld(id) { set(st => ({ held: st.held.filter(x => x.id !== id) })); },

  checkout({ method, paid, debt = false }) {
    const st = get(); const s = st.settings;
    const c = calcCart(st.cart, s);
    const date = Date.now();
    const counter = st.counter + 1;
    const day = new Date(date).setHours(0, 0, 0, 0);
    const queue = s.queueNo ? (st.queue.day === day ? st.queue.n + 1 : 1) : null;
    const sale = {
      id: uid(), no: receiptNo(s, counter, date), date,
      items: c.lines.map(l => ({ pid: l.pid, name: l.name, price: l.price, basePrice: l.basePrice, grosir: l.grosir, cost: l.cost || 0, qty: l.qty, unit: l.unit || 'pcs', disc: l.disc || 0, total: l.total, emoji: l.emoji })),
      extra: c.extra, extraLabel: c.extra ? (s.extraLabel || 'Biaya tambahan') : '', roundAdj: c.roundAdj, saved: c.saved, queue, shiftId: st.shift?.id || null,
      qty: c.qty, subtotal: c.subtotal, discount: c.discount, discLabel: st.cart.discType === 'pct' && st.cart.discVal ? `${st.cart.discVal}%` : '',
      service: c.service, servicePct: s.servicePct, tax: c.tax, taxPct: s.taxPct, total: c.total, cost: c.cost,
      method: debt ? 'debt' : method, paid: debt ? (paid || 0) : paid, change: debt ? 0 : Math.max(0, paid - c.total),
      status: debt && (paid || 0) < c.total ? 'debt' : 'paid',
      payments: debt && paid ? [{ date, amount: paid, method }] : [],
      customer: st.cart.customer || '', customerId: st.cart.customerId || null, note: st.cart.note || '',
      cashier: s.cashier || '', phone: st.cart.phone || '', address: st.cart.address || '',
      due: st.cart.due || null, work: st.cart.due ? 'process' : null,
      voucher: c.voucher ? c.voucher.code : '', vDisc: c.vDisc, promo: c.promo ? c.promo.name : '', promoDisc: c.promoDisc, pointsUsed: c.pointsUsed, pDisc: c.pDisc, express: c.express,
      pcs: Number(st.cart.pcs) || 0, parfum: st.cart.parfum || '', delivery: !!st.cart.delivery, photos: st.cart.photos || [], rack: ''
    };
    sale.items = sale.items.map((it, i) => ({ ...it, note: c.lines[i].note || '', charge: c.lines[i].charge, minQty: c.lines[i].minApplied ? c.lines[i].minQty : 0 }));
    const sold = {}; sale.items.forEach(i => { if (i.pid) sold[i.pid] = (sold[i.pid] || 0) + i.qty; });
    let customers = st.customers;
    if (sale.customer && !sale.customerId) {
      const ex = customers.find(x => x.name.toLowerCase() === sale.customer.toLowerCase());
      if (ex) sale.customerId = ex.id;
      else { const nc = { id: uid(), name: sale.customer, phone: sale.phone || '', note: '', created: date }; customers = [...customers, nc]; sale.customerId = nc.id; }
    }
    if (sale.customerId && sale.phone) customers = customers.map(x => (x.id === sale.customerId && !x.phone ? { ...x, phone: sale.phone } : x));
    if (!sale.phone && sale.customerId) sale.phone = customers.find(x => x.id === sale.customerId)?.phone || '';
    if (!sale.address && sale.customerId) sale.address = customers.find(x => x.id === sale.customerId)?.address || '';
    // poin member & saldo
    if (sale.customerId) {
      const earn = s.pointsOn ? Math.floor(sale.total / Math.max(1, Number(s.pointEvery) || 10000)) : 0;
      sale.pointsEarned = earn;
      const saldoPaid = sale.method === 'saldo' ? sale.total : 0;
      customers = customers.map(x => (x.id === sale.customerId ? { ...x, points: Math.max(0, (x.points || 0) + earn - (sale.pointsUsed || 0)), balance: Math.max(0, (x.balance || 0) - saldoPaid) } : x));
      const cx = customers.find(x => x.id === sale.customerId);
      sale.pointsAfter = cx?.points || 0; if (saldoPaid) sale.balanceAfter = cx?.balance || 0;
    }
    const vouchers = sale.voucher ? st.vouchers.map(v => (v.code.toUpperCase() === sale.voucher.toUpperCase() ? { ...v, used: (v.used || 0) + 1 } : v)) : st.vouchers;
    set({
      sales: [sale, ...st.sales], counter, cart: emptyCart(), customers, vouchers, ...(queue ? { queue: { day, n: queue } } : {}),
      stockLog: logPush(st.stockLog, st.products.filter(p => sold[p.id] && p.stock != null).map(p => ({ pid: p.id, name: p.name, unit: p.unit, delta: -sold[p.id], type: 'sale', note: sale.no, after: Math.max(0, Math.round((p.stock - sold[p.id]) * 100) / 100), date }))),
      products: st.products.map(p => (sold[p.id] ? { ...p, sold: Math.round(((p.sold || 0) + sold[p.id]) * 100) / 100, stock: p.stock != null ? Math.max(0, Math.round((p.stock - sold[p.id]) * 100) / 100) : null } : p))
    });
    return sale;
  },
  setWork(id, work) { set(st => ({ sales: st.sales.map(x => (x.id === id ? { ...x, work, [work + 'At']: Date.now() } : x)) })); },
  setBizType(type) {
    const b = bizOf(type);
    set(st => ({ settings: { ...st.settings, bizType: type, trackOrders: !!b.track, ...(b.prefix && st.settings.prefix === 'INV' ? { prefix: b.prefix } : {}) } }));
  },
  voidSale(id, reason = '') {
    const st = get(); const sale = st.sales.find(x => x.id === id); if (!sale || sale.status === 'void') return;
    const back = {}; sale.items.forEach(i => { if (i.pid) back[i.pid] = (back[i.pid] || 0) + i.qty; });
    const refund = sale.method === 'saldo' ? sale.total : 0;
    const customers = sale.customerId ? st.customers.map(x => (x.id === sale.customerId ? { ...x, points: Math.max(0, (x.points || 0) - (sale.pointsEarned || 0) + (sale.pointsUsed || 0)), balance: (x.balance || 0) + refund } : x)) : st.customers;
    get().logAct('void', `Batal transaksi ${sale.no} ${'Rp' + sale.total.toLocaleString('id-ID')}${reason ? ' · ' + reason : ''}`);
    set({
      customers,
      sales: st.sales.map(x => (x.id === id ? { ...x, status: 'void', voidAt: Date.now(), voidReason: reason } : x)),
      products: st.products.map(p => (back[p.id] ? { ...p, sold: Math.max(0, (p.sold || 0) - back[p.id]), stock: p.stock != null ? Math.round((p.stock + back[p.id]) * 100) / 100 : null } : p)),
      stockLog: logPush(st.stockLog, st.products.filter(p => back[p.id] && p.stock != null).map(p => ({ pid: p.id, name: p.name, unit: p.unit, delta: back[p.id], type: 'void', note: sale.no, after: Math.round((p.stock + back[p.id]) * 100) / 100, date: Date.now() })))
    });
  },
  payDebt(id, amount, method = 'cash') {
    set(st => ({
      sales: st.sales.map(x => {
        if (x.id !== id) return x;
        const payments = [...(x.payments || []), { date: Date.now(), amount, method }];
        const paid = payments.reduce((a, p) => a + p.amount, 0);
        return { ...x, payments, paid, status: paid >= x.total ? 'paid' : 'debt', settledAt: paid >= x.total ? Date.now() : undefined };
      })
    }));
  },

  // ---------- finance ----------
  saveFinance(f) {
    set(st => {
      const exists = st.finance.some(x => x.id === f.id);
      return { finance: exists ? st.finance.map(x => (x.id === f.id ? { ...x, ...f } : x)) : [{ id: uid(), date: Date.now(), ...f }, ...st.finance] };
    });
  },
  deleteFinance(id) { set(st => ({ finance: st.finance.filter(f => f.id !== id) })); },
  deleteFinances(ids) { const k = new Set(ids); const st = get(); const removed = st.finance.filter(f => k.has(f.id)); set({ finance: st.finance.filter(f => !k.has(f.id)) }); return removed; },
  restoreFinances(list) { set(st => ({ finance: [...list, ...st.finance].sort((a, b) => b.date - a.date) })); },
  restoreFinance(f) { set(st => ({ finance: [f, ...st.finance].sort((a, b) => b.date - a.date) })); },

  // ---------- customers ----------
  saveCustomer(c) {
    set(st => {
      const exists = st.customers.some(x => x.id === c.id);
      return { customers: exists ? st.customers.map(x => (x.id === c.id ? { ...x, ...c } : x)) : [...st.customers, { id: uid(), created: Date.now(), ...c }] };
    });
  },
  deleteCustomer(id) { set(st => ({ customers: st.customers.filter(c => c.id !== id) })); },
  deleteCustomers(ids) { const k = new Set(ids); const st = get(); const removed = st.customers.filter(c => k.has(c.id)); set({ customers: st.customers.filter(c => !k.has(c.id)) }); return removed; },
  restoreCustomers(list) { set(st => ({ customers: [...st.customers, ...list] })); },

  // ---------- repeat order ----------
  repeatSale(id) {
    const st = get(); const sale = st.sales.find(x => x.id === id); if (!sale) return 0;
    const items = sale.items.map(i => {
      const p = i.pid && st.products.find(x => x.id === i.pid);
      return { key: uid(), pid: p ? p.id : null, custom: !p, name: p ? p.name : i.name, price: p ? p.price : (i.basePrice ?? i.price), cost: p ? p.cost || 0 : i.cost || 0, qty: i.qty, disc: 0, emoji: p ? p.emoji : i.emoji, unit: i.unit || 'pcs', wsMin: p?.wsMin || 0, wsPrice: p?.wsPrice || 0 };
    });
    set({ cart: { ...emptyCart(), items, customer: sale.customer || '', customerId: sale.customerId || null, phone: sale.phone || '', address: sale.address || '' } });
    return items.length;
  },

  // ---------- shifts (buka / tutup kasir) ----------
  openShift(openCash, cashier) {
    const sh = { id: uid(), openAt: Date.now(), openCash: Number(openCash) || 0, cashier: cashier || get().settings.cashier || '' };
    set({ shift: sh });
    return sh;
  },
  closeShift(countedCash, note = '') {
    const st = get(); if (!st.shift) return null;
    const sum = shiftSummary(st, st.shift);
    const done = { ...st.shift, closeAt: Date.now(), countedCash: Number(countedCash) || 0, expected: sum.expected, diff: (Number(countedCash) || 0) - sum.expected, summary: sum, note };
    set({ shift: null, shifts: [done, ...st.shifts].slice(0, 200) });
    get().logAct('kasir', `Tutup kasir${done.cashier ? ' (' + done.cashier + ')' : ''} · selisih Rp${done.diff.toLocaleString('id-ID')}`);
    return done;
  },

  // ubah data pelanggan di transaksi yang sudah tersimpan (misal nota dibuat tanpa nama)
  updateSaleCustomer(id, d) {
    const st = get(); const sale = st.sales.find(x => x.id === id); if (!sale) return;
    let customers = st.customers; let customerId = d.customerId ?? null;
    const name = String(d.customer || '').trim();
    if (!customerId && name) {
      const ex = customers.find(c => c.name.toLowerCase() === name.toLowerCase());
      if (ex) customerId = ex.id;
      else if (st.settings.trackOrders || d.phone) { customerId = uid(); customers = [...customers, { id: customerId, name, phone: d.phone || '', address: d.address || '', note: '', created: Date.now() }]; }
    }
    set({ customers, sales: st.sales.map(x => (x.id === id ? { ...x, customer: name, customerId, phone: d.phone || '', address: d.address || '' } : x)) });
    get().logAct('nota', `Data pelanggan nota ${sale.no} diubah${sale.customer && sale.customer !== name ? `: ${sale.customer} → ${name || 'tanpa nama'}` : name ? ` jadi ${name}` : ''}`);
  },
  // nomor nota berikutnya bisa diatur (misal lanjut dari nota kertas: 101)
  setNextNo(n) { const v = Math.max(1, Math.floor(Number(n) || 1)); set({ counter: v - 1 }); get().logAct('nota', `Nomor nota berikutnya diatur ke ${receiptNo(get().settings, v)}`); },
  // ---------- fitur v1.5 ----------
  savePromo(p) { set(st => { const ex = st.promos.some(x => x.id === p.id); return { promos: ex ? st.promos.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [...st.promos, { id: uid(), active: true, ...p }] }; }); },
  deletePromo(id) { set(st => ({ promos: st.promos.filter(p => p.id !== id) })); },
  savePickup(p) { set(st => { const ex = st.pickups.some(x => x.id === p.id); return { pickups: ex ? st.pickups.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [...st.pickups, { id: uid(), done: {}, ...p }] }; }); },
  deletePickup(id) { set(st => ({ pickups: st.pickups.filter(p => p.id !== id) })); },
  markPickup(id) { const k = new Date().toDateString(); set(st => ({ pickups: st.pickups.map(p => (p.id === id ? { ...p, done: { ...(p.done || {}), [k]: Date.now() } } : p)) })); },
  saveComplaint(c) { set(st => { const ex = st.complaints.some(x => x.id === c.id); return { complaints: ex ? st.complaints.map(x => (x.id === c.id ? { ...x, ...c } : x)) : [{ id: uid(), date: Date.now(), status: 'open', ...c }, ...st.complaints] }; }); },
  deleteComplaint(id) { set(st => ({ complaints: st.complaints.filter(c => c.id !== id) })); },
  rateSale(id, rating) { set(st => ({ sales: st.sales.map(x => (x.id === id ? { ...x, rating, ratedAt: Date.now() } : x)) })); },

  // ---------- fitur tambahan ----------
  logAct(type, text) { set(st => ({ activity: [{ id: uid(), type, text, date: Date.now(), who: st.settings.cashier || '' }, ...(st.activity || [])].slice(0, 500) })); },
  setQris(qris) { set({ qris }); storage.set('qris', qris); },
  saveVoucher(v) {
    const code = String(v.code || '').trim().toUpperCase(); if (!code) return;
    set(st => { const ex = st.vouchers.some(x => x.id === v.id); return { vouchers: ex ? st.vouchers.map(x => (x.id === v.id ? { ...x, ...v, code } : x)) : [{ id: uid(), used: 0, active: true, created: Date.now(), ...v, code }, ...st.vouchers] }; });
    get().logAct('voucher', `Voucher ${code} disimpan`);
  },
  deleteVoucher(id) { set(st => ({ vouchers: st.vouchers.filter(v => v.id !== id) })); },
  topUp(customerId, amount, method = 'cash', note = '') {
    const st = get(); const c = st.customers.find(x => x.id === customerId); if (!c || !amount) return;
    const after = Math.max(0, (c.balance || 0) + amount);
    set({ customers: st.customers.map(x => (x.id === customerId ? { ...x, balance: after } : x)), deposits: [{ id: uid(), customerId, name: c.name, amount, method, note, after, date: Date.now() }, ...st.deposits].slice(0, 2000) });
    get().logAct('saldo', `${amount > 0 ? 'Isi' : 'Tarik'} saldo ${c.name} Rp${Math.abs(amount).toLocaleString('id-ID')}`);
  },
  adjustPoints(customerId, delta, note = '') {
    set(st => ({ customers: st.customers.map(x => (x.id === customerId ? { ...x, points: Math.max(0, (x.points || 0) + delta) } : x)) }));
    const c = get().customers.find(x => x.id === customerId); get().logAct('poin', `Poin ${c?.name} ${delta > 0 ? '+' : ''}${delta}${note ? ' · ' + note : ''}`);
  },
  savePayable(p) { set(st => { const ex = st.payables.some(x => x.id === p.id); return { payables: ex ? st.payables.map(x => (x.id === p.id ? { ...x, ...p } : x)) : [{ id: uid(), date: Date.now(), payments: [], ...p }, ...st.payables] }; }); },
  deletePayable(id) { set(st => ({ payables: st.payables.filter(p => p.id !== id) })); },
  payPayable(id, amount, asExpense = true) {
    const st = get(); const p = st.payables.find(x => x.id === id); if (!p || !amount) return;
    const payments = [...(p.payments || []), { date: Date.now(), amount }];
    const paid = payments.reduce((a, x) => a + x.amount, 0);
    set({ payables: st.payables.map(x => (x.id === id ? { ...x, payments, settledAt: paid >= x.amount ? Date.now() : undefined } : x)), finance: asExpense ? [{ id: uid(), type: 'out', amount, cat: 'bahan', note: `Bayar utang ${p.supplier}${p.note ? ' · ' + p.note : ''}`, date: Date.now() }, ...st.finance] : st.finance });
    get().logAct('utang', `Bayar utang ke ${p.supplier} Rp${amount.toLocaleString('id-ID')}`);
  },
  saveBill(b) { set(st => { const ex = st.bills.some(x => x.id === b.id); return { bills: ex ? st.bills.map(x => (x.id === b.id ? { ...x, ...b } : x)) : [...st.bills, { id: uid(), paid: {}, ...b }] }; }); },
  deleteBill(id) { set(st => ({ bills: st.bills.filter(b => b.id !== id) })); },
  recordBill(id, amount) {
    const st = get(); const b = st.bills.find(x => x.id === id); if (!b) return;
    const d = new Date(); const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
    const fid = uid();
    set({ bills: st.bills.map(x => (x.id === id ? { ...x, paid: { ...(x.paid || {}), [key]: fid } } : x)), finance: [{ id: fid, type: 'out', amount: amount ?? b.amount, cat: b.cat || 'lain', note: b.name, date: Date.now() }, ...st.finance] });
  },
  saveTodo(t) { set(st => { const ex = st.todos.some(x => x.id === t.id); return { todos: ex ? st.todos.map(x => (x.id === t.id ? { ...x, ...t } : x)) : [...st.todos, { id: uid(), done: 0, daily: false, created: Date.now(), ...t }] }; }); },
  toggleTodo(id) { set(st => ({ todos: st.todos.map(t => (t.id === id ? { ...t, done: t.done ? 0 : Date.now() } : t)) })); },
  deleteTodo(id) { set(st => ({ todos: st.todos.filter(t => t.id !== id) })); },
  setRack(id, rack) { set(st => ({ sales: st.sales.map(x => (x.id === id ? { ...x, rack } : x)) })); },
  importCustomers(rows) {
    const st = get(); let customers = [...st.customers]; let added = 0, updated = 0;
    for (const r of rows) {
      const name = String(r.name || '').trim(); if (!name) continue;
      const i = customers.findIndex(c => c.name.toLowerCase() === name.toLowerCase() || (r.phone && c.phone && c.phone.replace(/\D/g, '') === String(r.phone).replace(/\D/g, '')));
      const data = { name, ...(r.phone ? { phone: r.phone } : {}), ...(r.address ? { address: r.address } : {}), ...(r.group ? { group: r.group } : {}), ...(r.birthday ? { birthday: r.birthday } : {}), ...(r.note ? { note: r.note } : {}) };
      if (i >= 0) { customers[i] = { ...customers[i], ...data }; updated++; } else { customers.push({ id: uid(), created: Date.now(), phone: '', note: '', ...data }); added++; }
    }
    set({ customers }); get().logAct('pelanggan', `Impor pelanggan: ${added} baru, ${updated} diperbarui`);
    return { added, updated };
  },

  // ---------- data ----------
  exportData() { const st = get(); return { app: 'StrukKu', v: SCHEMA, exported: Date.now(), settings: st.settings, categories: st.categories, products: st.products, sales: st.sales, finance: st.finance, customers: st.customers, held: st.held, counter: st.counter, stockLog: st.stockLog, shifts: st.shifts, shift: st.shift, queue: st.queue, logo: st.logo, qris: st.qris, ...Object.fromEntries(EXTRA_KEYS.map(k => [k, st[k]])) }; },
  importData(d) {
    if (!d || d.app !== 'StrukKu') throw new Error('File bukan cadangan StrukKu');
    const base = blank();
    set({ ...base, ...d, settings: { ...base.settings, ...d.settings, lock: { ...base.settings.lock, ...(d.settings?.lock || {}) } }, cart: emptyCart(), logo: d.logo || null, qris: d.qris || null });
    storage.set('logo', d.logo || null); storage.set('qris', d.qris || null);
  },
  resetAll(keepSettings = true) {
    const st = get();
    set({ ...blank(), settings: keepSettings ? st.settings : { ...DEFAULT_SETTINGS, onboarded: true }, logo: keepSettings ? st.logo : null });
  }
}));

// Persist (debounced) — logo is kept under its own key so big images aren't rewritten every change.
let timer = null;
export function startPersist() {
  useStore.subscribe(st => {
    if (!st.hydrated) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const st = useStore.getState();
      const { settings, categories, products, sales, finance, customers, held, counter, cart, stockLog, shifts, shift, queue, v } = st;
      storage.set('db', { v, settings, categories, products, sales, finance, customers, held, counter, cart, stockLog, shifts, shift, queue, ...Object.fromEntries(EXTRA_KEYS.map(k => [k, st[k]])) });
    }, 250);
  });
}
