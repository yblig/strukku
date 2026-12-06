// Receipt model → ESC/POS bytes (printer) and → canvas (preview / share image).
// One builder produces "blocks"; both outputs render the same blocks so what you
// see on screen is what comes out of the printer.
import QRCode from 'qrcode';
import { rp, fmtReceiptDate, fmtDateTime } from './format.js';
import { methodName, fmtQty, bizOf } from '../store.js';
const dueFmt = ts => { const d = new Date(ts); return ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()] + ', ' + fmtReceiptDate(ts); };

export const charsFor = paper => (paper === 80 ? 48 : 32);
export const dotsFor = paper => (paper === 80 ? 576 : 384);

// ---------- text helpers ----------
export function clean(s) {
  return String(s ?? '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/•/g, '*')
    .replace(/[^\x20-\x7E\n]/g, '')
    .replace(/[ \t]+/g, ' ');
}
function wrap(text, w) {
  const out = [];
  for (const para of clean(text).split('\n')) {
    const words = para.trim().split(' ').filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let line = '';
    for (let word of words) {
      while (word.length > w) { if (line) { out.push(line); line = ''; } out.push(word.slice(0, w)); word = word.slice(w); }
      if (!word) continue;
      if (!line) line = word;
      else if ((line + ' ' + word).length <= w) line += ' ' + word;
      else { out.push(line); line = word; }
    }
    if (line) out.push(line);
  }
  return out;
}
function rowLines(left, right, w) {
  left = clean(left); right = clean(right);
  if (left.length + right.length + 1 <= w) return [left + ' '.repeat(w - left.length - right.length) + right];
  const ls = wrap(left, w);
  const last = ls[ls.length - 1];
  if (last.length + right.length + 1 <= w) { ls[ls.length - 1] = last + ' '.repeat(w - last.length - right.length) + right; return ls; }
  return [...ls, ' '.repeat(Math.max(0, w - right.length)) + right];
}

// ---------- block builder ----------
function B(w, compact = false) {
  const blocks = [];
  const api = {
    blocks,
    text(t, o = {}) {
      const big = !!o.big; const cw = big ? Math.floor(w / 2) : w;
      wrap(t, cw).forEach(l => blocks.push({ t: 'line', text: l, align: o.align || 'l', bold: !!o.bold, big, tall: !!o.tall }));
      return api;
    },
    row(l, r, o = {}) {
      const cw = o.tall ? w : w;
      rowLines(l, r, cw).forEach(x => blocks.push({ t: 'line', text: x, align: 'l', bold: !!o.bold, tall: !!o.tall }));
      return api;
    },
    // satu baris apa adanya (spasi tidak dirapatkan) untuk tabel/kolom
    raw(t, o = {}) {
      const x = String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '').slice(0, w);
      blocks.push({ t: 'line', text: x, align: o.align || 'l', bold: !!o.bold, big: false, tall: false });
      return api;
    },
    hr(ch = '-') { blocks.push({ t: 'line', text: ch.repeat(w), align: 'l' }); return api; },
    blank() { if (!compact) blocks.push({ t: 'line', text: '', align: 'l' }); return api; },
    logo() { blocks.push({ t: 'logo' }); return api; },
    qr(data) { blocks.push({ t: 'qr', data }); return api; }
  };
  return api;
}

function storeHead(b, s, hasLogo) {
  if (s.showLogo && hasLogo) b.logo();
  if (s.storeName) b.text(s.storeName, { align: 'c', big: true, bold: true });
  if (s.address) b.text(s.address, { align: 'c' });
  if (s.header) b.text(s.header, { align: 'c' });
  if (s.phone) b.text('Telp/WA ' + s.phone, { align: 'c' });
  if (s.showWebOnReceipt !== false) { const web = [s.website, s.instagram && (s.instagram.startsWith('@') ? s.instagram : '@' + s.instagram)].filter(Boolean).join(' | '); if (web) b.text(web, { align: 'c' }); }
}

// "auto" = laundry pakai model tabel (seperti nota laundry), usaha lain model daftar
export const isTableStyle = s => (s.receiptStyle || 'auto') === 'table' || ((s.receiptStyle || 'auto') === 'auto' && s.bizType === 'laundry');

function payLines(b, sale, s) {
  if (sale.method === 'debt') {
    const paid = (sale.payments || []).reduce((a, p) => a + p.amount, 0);
    if (paid) b.row('Sudah dibayar', rp(paid, false));
    // belum bayar sama sekali: cukup total + cap BELUM LUNAS, tanpa baris bayar
    if (sale.status === 'debt' && !paid && s.stampOn !== false) return;
    if (sale.status === 'debt') { b.row(paid ? (s.trackOrders ? 'SISA BAYAR' : 'SISA (KASBON)') : 'Belum dibayar', rp(sale.total - paid), { bold: true }); }
    else b.text('*** LUNAS ***', { align: 'c', bold: true });
  } else {
    b.row(`Bayar (${methodName(sale.method)})`, rp(sale.paid, false));
    if (sale.method === 'cash') b.row('Kembali', rp(sale.change, false));
  }
}
function extraLines(b, sale) {
  if (sale.discount) b.row('Diskon' + (sale.discLabel ? ` ${sale.discLabel}` : ''), '-' + rp(sale.discount, false));
  if (sale.vDisc) b.row(`Voucher ${sale.voucher}`, '-' + rp(sale.vDisc, false));
  if (sale.promoDisc) b.row(`Promo ${sale.promo}`, '-' + rp(sale.promoDisc, false));
  if (sale.pDisc) b.row(`Tukar ${sale.pointsUsed} poin`, '-' + rp(sale.pDisc, false));
  if (sale.express) b.row('Layanan kilat', rp(sale.express, false));
  if (sale.service) b.row(`Layanan ${sale.servicePct}%`, rp(sale.service, false));
  if (sale.tax) b.row(`Pajak ${sale.taxPct}%`, rp(sale.tax, false));
  if (sale.extra) b.row(sale.extraLabel || 'Biaya tambahan', rp(sale.extra, false));
  if (sale.roundAdj) b.row('Pembulatan', (sale.roundAdj > 0 ? '' : '-') + rp(Math.abs(sale.roundAdj), false));
}
// info pesanan: jumlah potong, pewangi, antar, rak
function orderInfo(sale) {
  const out = [];
  if (sale.pcs) out.push(['Jml potong', `${sale.pcs} pcs`]);
  if (sale.parfum) out.push(['Pewangi', sale.parfum]);
  if (sale.express) out.push(['Layanan', 'KILAT']);
  if (sale.delivery) out.push(['Pengambilan', 'DIANTAR']);
  if (sale.rack) out.push(['Rak', sale.rack]);
  return out;
}
function stampLines(b, sale, s) {
  if (s.stampOn === false || sale.status === 'void') return;
  b.blank();
  b.text(sale.status === 'debt' ? 'BELUM LUNAS' : 'LUNAS', { align: 'c', big: true, bold: true });
}
function memberLines(b, sale, s) {
  if (sale.pointsEarned || sale.pointsUsed) b.text(`Poin +${sale.pointsEarned || 0}${sale.pointsUsed ? ` -${sale.pointsUsed}` : ''} | Total poin ${sale.pointsAfter ?? 0}`, { align: 'c' });
  if (sale.method === 'saldo' && sale.balanceAfter != null) b.text(`Sisa saldo ${rp(sale.balanceAfter)}`, { align: 'c' });
  if (s.bankOnReceipt !== false && s.bankInfo && (sale.status === 'debt' || sale.method === 'transfer')) {
    b.hr(); b.text('Transfer ke:', { bold: true }); s.bankInfo.split('\n').filter(x => x.trim()).forEach(l => b.text(l));
  }
}
function tailLines(b, sale, s) {
  if (s.showSaved !== false && sale.saved > 0) { b.blank(); b.text(`Anda hemat ${rp(sale.saved)}`, { align: 'c', bold: true }); }
  if (sale.status === 'void') { b.blank(); b.text('*** TRANSAKSI DIBATALKAN ***', { align: 'c', bold: true }); }
  if (sale.note) { b.hr(); b.text('Catatan: ' + sale.note); }
}
function footLines(b, s) {
  if (s.footer) b.text(s.footer, { align: 'c' });
  if (s.showQr && s.qrText) { b.blank(); b.qr(s.qrText); if (s.qrLabel) b.text(s.qrLabel, { align: 'c' }); }
}

export function buildSaleReceipt(sale, s, opts = {}) {
  return isTableStyle(s) ? buildTableReceipt(sale, s, opts) : buildListReceipt(sale, s, opts);
}

function buildListReceipt(sale, s, { hasLogo = false, copy = '' } = {}) {
  const w = charsFor(s.paper);
  const b = B(w, !!s.compactReceipt);
  storeHead(b, s, hasLogo);
  b.hr('=');
  if (copy) b.text(copy, { align: 'c', bold: true });
  if (sale.queue) { b.text('NO. ANTRIAN', { align: 'c' }); b.text(String(sale.queue).padStart(3, '0'), { align: 'c', big: true, bold: true }); b.hr(); }
  b.row('No', sale.no);
  b.row('Tanggal', fmtReceiptDate(sale.date));
  if (s.showCashier && (sale.cashier || s.cashier)) b.row('Kasir', sale.cashier || s.cashier);
  if (s.showCustomer && sale.customer) b.row('Pelanggan', sale.customer);
  if (s.showCustomer && sale.phone) b.row('No. HP', sale.phone);
  if (s.showCustomer && sale.address) b.text('Alamat: ' + sale.address);
  if (sale.due) b.row('Selesai', dueFmt(sale.due), { bold: true });
  orderInfo(sale).forEach(([k, v]) => b.row(k, v));
  b.hr();
  for (const it of sale.items) {
    b.text(it.name, { bold: false });
    b.row(`  ${fmtQty(it.qty, it.unit)}${it.minQty ? ` (min ${fmtQty(it.minQty)})` : ''} x ${rp(it.price, false)}${it.grosir ? ' (grosir)' : ''}`, rp(Math.round(it.price * (it.charge ?? it.qty)), false));
    if (it.disc) b.row('  Diskon', '-' + rp(it.disc, false));
    if (it.note) b.text('  * ' + it.note);
  }
  b.hr();
  b.row(`Subtotal (${sale.qty} item)`, rp(sale.subtotal, false));
  extraLines(b, sale);
  b.row('TOTAL', rp(sale.total), { bold: true, tall: true });
  payLines(b, sale, s);
  stampLines(b, sale, s);
  memberLines(b, sale, s);
  tailLines(b, sale, s);
  if (sale.due && s.bizType === 'laundry' && !s.compactReceipt) { b.hr(); b.text('Bawa nota ini saat mengambil cucian.', { align: 'c' }); }
  b.hr('=');
  footLines(b, s);
  return b.blocks;
}

// Model nota: tabel No | Jenis | Banyaknya | Harga | Total + tanggal diambil + tanda tangan
function buildTableReceipt(sale, s, { hasLogo = false, copy = '' } = {}) {
  const w = charsFor(s.paper);
  const b = B(w, !!s.compactReceipt);
  const wide = w >= 48;
  storeHead(b, s, hasLogo);
  b.hr('=');
  if (copy) b.text(copy, { align: 'c', bold: true });
  if (sale.queue) { b.text('NO. ANTRIAN', { align: 'c' }); b.text(String(sale.queue).padStart(3, '0'), { align: 'c', big: true, bold: true }); b.hr(); }

  // kepala nota, rata kiri dengan titik dua sejajar
  const kv = [['Tanggal', fmtReceiptDate(sale.date)]];
  if (s.showCustomer) { kv.push(['Nama', sale.customer || '']); kv.push(['Telp/HP', sale.phone || '']); }
  kv.push(['No.', sale.no]);
  if (s.showCashier && (sale.cashier || s.cashier)) kv.push(['Kasir', sale.cashier || s.cashier]);
  if (s.showCustomer && sale.address) kv.push(['Alamat', sale.address]);
  if (sale.due) kv.push(['Selesai', dueFmt(sale.due), true]);
  orderInfo(sale).forEach(([k, v]) => kv.push([k, v, k === 'Layanan' || k === 'Pengambilan']));
  const kw = Math.max(...kv.map(([k]) => k.length));
  kv.forEach(([k, v, bold]) => {
    const lines = wrap(v || '', w - kw - 3);
    (lines.length ? lines : ['']).forEach((l, i) => b.raw((i ? ' '.repeat(kw + 3) : k.padEnd(kw) + ' : ') + l, { bold }));
  });

  // ukuran kolom dihitung dari isi supaya angka tidak terpotong
  const rows = sale.items.map((it, i) => ({
    no: String(i + 1),
    name: clean(it.name) + (it.unit && it.unit !== 'pcs' ? ` (${it.unit})` : '') + (it.grosir ? ' *grosir' : '') + (it.minQty ? ` *min ${fmtQty(it.minQty)}` : ''),
    note: it.note ? clean(it.note) : '',
    qty: fmtQty(it.qty, null),
    price: rp(it.price, false),
    total: rp(Math.round(it.price * (it.charge ?? it.qty)), false),
    disc: it.disc,
    discStr: it.disc ? '-' + rp(it.disc, false) : ''
  }));
  const H = { no: 'No', name: 'Jenis', qty: wide ? 'Banyak' : 'Jml', price: 'Harga', total: 'Total' };
  const cw = k => Math.max(H[k].length, ...rows.map(r => r[k].length));
  const nW = cw('no'), qW = cw('qty'), pW = cw('price'), tW = Math.max(cw('total'), ...rows.map(r => r.discStr.length));
  const jW = w - (nW + qW + pW + tW + 4);
  b.hr('=');
  if (jW >= 16) {
    // kertas lebar: satu baris per barang
    const line = (no, name, qty, price, total) => no.padEnd(nW) + '|' + name.padEnd(jW) + '|' + qty.padStart(qW) + '|' + price.padStart(pW) + '|' + total.padStart(tW);
    b.raw(line(H.no, H.name, H.qty, H.price, H.total), { bold: true });
    b.hr();
    for (const r of rows) {
      wrap(r.name, jW).forEach((part, i) => b.raw(i === 0 ? line(r.no, part, r.qty, r.price, r.total) : line('', part, '', '', '')));
      if (r.note) wrap('* ' + r.note, jW).forEach(part => b.raw(line('', part, '', '', '')));
      if (r.disc) b.raw(line('', 'Diskon', '', '', r.discStr));
    }
  } else {
    // kertas kecil: nama di baris atas, angka di baris bawah, kolom tetap lurus
    const avail = w - nW - 1;
    const extra = Math.max(0, avail - (qW + pW + tW + 2));
    const q2 = qW + Math.floor(extra / 3), p2 = pW + Math.floor(extra / 3), t2 = avail - q2 - p2 - 2;
    const nums = (qty, price, total) => qty.padStart(q2) + '|' + price.padStart(p2) + '|' + total.padStart(t2);
    const pre = no => no.padEnd(nW) + '|';
    b.raw(pre(H.no) + H.name, { bold: true });
    b.raw(pre('') + nums(q2 >= 6 ? 'Banyak' : H.qty, H.price, H.total), { bold: true });
    b.hr();
    rows.forEach(r => {
      wrap(r.name, avail).forEach((part, i) => b.raw(pre(i ? '' : r.no) + part));
      if (r.note) wrap('* ' + r.note, avail).forEach(part => b.raw(pre('') + part));
      b.raw(pre('') + nums(r.qty, r.price, r.total));
      if (r.disc) b.raw(pre('') + nums('', 'Diskon', r.discStr));
    });
  }
  b.hr();

  const adj = sale.discount || sale.service || sale.tax || sale.extra || sale.roundAdj || sale.vDisc || sale.pDisc || sale.express || sale.promoDisc;
  if (adj) { b.row(`Subtotal (${sale.qty} item)`, rp(sale.subtotal, false)); extraLines(b, sale); }
  b.row('TOTAL', rp(sale.total), { bold: true, tall: true });
  payLines(b, sale, s);
  stampLines(b, sale, s);
  memberLines(b, sale, s);
  tailLines(b, sale, s);

  b.hr();
  b.raw('Tanggal Diambil : ' + (sale.doneAt ? fmtReceiptDate(sale.doneAt) : '.'.repeat(Math.max(4, w - 18))));
  if (s.showSign !== false && !s.compactReceipt) {
    const half = Math.floor(w / 2);
    const cell = t => { const pad = Math.max(0, half - t.length); const l = Math.floor(pad / 2); return ' '.repeat(l) + t + ' '.repeat(pad - l); };
    const dots = '(' + '.'.repeat(Math.max(6, half - 4)) + ')';
    b.blank();
    b.raw(cell('Penerima') + cell('Hormat Kami'));
    b.blank(); b.blank();
    b.raw(cell(dots) + cell(dots));
  }
  if (sale.due && s.bizType === 'laundry' && !s.compactReceipt) { b.blank(); b.text('Bawa nota ini saat mengambil cucian.', { align: 'c' }); }
  b.hr('=');
  footLines(b, s);
  return b.blocks;
}

// Small slip to stick on a laundry bag / order: one per bag ("1/3")
export function buildLabelReceipt(sale, s, { index = 1, total = 1 } = {}) {
  const w = charsFor(s.paper);
  const b = B(w);
  if (s.storeName) b.text(s.storeName, { align: 'c', bold: true });
  b.hr();
  b.text(sale.customer || 'Tanpa nama', { align: 'c', big: true, bold: true });
  if (sale.phone) b.text(sale.phone, { align: 'c' });
  if (sale.address) b.text(sale.address, { align: 'c' });
  b.row(sale.no, total > 1 ? `Kantong ${index}/${total}` : '', { bold: true });
  b.row('Masuk', fmtReceiptDate(sale.date));
  if (sale.due) b.row('Selesai', dueFmt(sale.due), { bold: true });
  orderInfo(sale).forEach(([k, v]) => b.row(k, v, { bold: k === 'Rak' || k === 'Pengambilan' || k === 'Layanan' }));
  b.hr();
  sale.items.forEach(it => { b.row(it.name, fmtQty(it.qty, it.unit)); if (it.note) b.text('  * ' + it.note); });
  if (sale.note) { b.hr(); b.text('Catatan: ' + sale.note, { bold: true }); }
  b.hr();
  b.text(sale.status === 'debt' ? `BELUM LUNAS - sisa ${rp(sale.total - (sale.payments || []).reduce((a, p) => a + p.amount, 0))}` : 'LUNAS', { align: 'c', bold: true });
  return b.blocks;
}

export function buildShiftReceipt(sh, s) {
  const w = charsFor(s.paper);
  const b = B(w); const x = sh.summary || {};
  if (s.storeName) b.text(s.storeName, { align: 'c', big: true, bold: true });
  b.text('LAPORAN TUTUP KASIR', { align: 'c', bold: true });
  b.hr('=');
  if (sh.cashier) b.row('Kasir', sh.cashier);
  b.row('Buka', fmtReceiptDate(sh.openAt));
  b.row('Tutup', fmtReceiptDate(sh.closeAt || Date.now()));
  b.hr();
  b.row('Jumlah transaksi', String(x.count || 0));
  b.row('Total penjualan', rp(x.omzet || 0, false));
  b.row('  Non-tunai (QRIS/TF)', rp(x.nonCash || 0, false));
  b.row('  Kasbon baru', rp(x.debtNew || 0, false));
  b.hr();
  b.text('UANG DI LACI', { bold: true });
  b.row('Modal awal', rp(sh.openCash || 0, false));
  b.row('+ Penjualan tunai', rp(x.cashSales || 0, false));
  if (x.cashDebtPaid) b.row('+ Bayar kasbon tunai', rp(x.cashDebtPaid, false));
  if (x.otherIn) b.row('+ Pemasukan lain', rp(x.otherIn, false));
  if (x.out) b.row('- Pengeluaran', rp(x.out, false));
  b.row('Seharusnya', rp(sh.expected ?? x.expected ?? 0), { bold: true });
  if (sh.countedCash != null) {
    b.row('Dihitung', rp(sh.countedCash), { bold: true });
    b.row('Selisih', (sh.diff > 0 ? '+' : '') + rp(sh.diff || 0), { bold: true, tall: true });
  }
  if (sh.note) { b.hr(); b.text('Catatan: ' + sh.note); }
  b.hr('=');
  b.blank(); b.text('(........................)', { align: 'c' });
  return b.blocks;
}

// Plain-text version of any receipt (for WhatsApp, monospace)
export function blocksToText(blocks, paper = 58) {
  const w = Math.min(charsFor(paper), 32); // WhatsApp on phones fits ~32 mono chars
  const out = [];
  for (const b of blocks) {
    if (b.t !== 'line') continue;
    let t = b.text.length > w && /^[-=]+$/.test(b.text) ? b.text.slice(0, w) : b.text;
    if (b.align === 'c') t = ' '.repeat(Math.max(0, Math.floor((w - t.length) / 2))) + t;
    out.push(t.replace(/\s+$/, ''));
  }
  return '```\n' + out.join('\n').replace(/\n{3,}/g, '\n\n') + '\n```';
}

export function buildReportReceipt(rep, s, { hasLogo = false } = {}) {
  const w = charsFor(s.paper);
  const b = B(w);
  if (s.storeName) b.text(s.storeName, { align: 'c', big: true, bold: true });
  b.text('LAPORAN ' + rep.label.toUpperCase(), { align: 'c', bold: true });
  b.text('Dicetak ' + fmtDateTime(Date.now()), { align: 'c' });
  b.hr('=');
  b.row('Jumlah transaksi', String(rep.count));
  b.row('Barang terjual', String(rep.qty));
  b.row('Penjualan (omzet)', rp(rep.omzet, false));
  b.row('Modal barang', '-' + rp(rep.cost, false));
  b.row('Laba kotor', rp(rep.gross, false), { bold: true });
  b.row('Pemasukan lain', rp(rep.otherIn, false));
  b.row('Pengeluaran', '-' + rp(rep.out, false));
  b.hr();
  b.row('LABA BERSIH', rp(rep.net), { bold: true, tall: true });
  b.hr();
  b.text('Per metode bayar', { bold: true });
  rep.methods.forEach(m => b.row('  ' + m.name, rp(m.amount, false)));
  if (rep.debtOpen) b.row('  Kasbon belum lunas', rp(rep.debtOpen, false));
  if (rep.top.length) {
    b.hr();
    b.text('Produk terlaris', { bold: true });
    rep.top.slice(0, 10).forEach((p, i) => b.row(`${i + 1}. ${p.name}`, fmtQty(p.qty, p.unit)));
  }
  if (rep.outCats.length) {
    b.hr();
    b.text('Rincian pengeluaran', { bold: true });
    rep.outCats.forEach(c => b.row('  ' + c.name, rp(c.amount, false)));
  }
  if (rep.voids) { b.hr(); b.row('Transaksi dibatalkan', String(rep.voids)); }
  b.hr('=');
  b.text('Tanda tangan', { align: 'c' });
  b.blank(); b.blank();
  b.text('(........................)', { align: 'c' });
  return b.blocks;
}

export function buildTestReceipt(s, { hasLogo = false } = {}) {
  const w = charsFor(s.paper);
  const b = B(w);
  storeHead(b, s, hasLogo);
  b.hr('=');
  b.text('TES PRINTER BERHASIL', { align: 'c', bold: true, tall: true });
  b.text(`Kertas ${s.paper} mm - ${w} karakter`, { align: 'c' });
  b.text(fmtDateTime(Date.now()), { align: 'c' });
  b.hr();
  b.text('Teks biasa abcdefghijklmnopqrstuvwxyz');
  b.text('TEBAL ABCDEFGHIJKLMNOPQRSTUVWXYZ', { bold: true });
  b.text('BESAR', { big: true, bold: true, align: 'c' });
  b.row('Kiri', 'Kanan');
  b.text('1234567890'.repeat(Math.ceil(w / 10)).slice(0, w));
  b.hr('=');
  if (s.footer) b.text(s.footer, { align: 'c' });
  if (s.showQr && s.qrText) { b.blank(); b.qr(s.qrText); }
  return b.blocks;
}

// ---------- monochrome bitmaps ----------
function loadImage(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

// Atkinson dithering → { w, h, bits: Uint8Array(w*h) 1 = black }
export async function logoBitmap(dataUrl, paper, pct = 60, mode = 'sharp', dark = 50) {
  const img = await loadImage(dataUrl);
  const maxW = dotsFor(paper);
  let w = Math.round(maxW * Math.min(100, Math.max(20, pct)) / 100 / 8) * 8;
  let h = Math.round(img.height * (w / img.width));
  const maxH = paper === 80 ? 300 : 220;
  if (h > maxH) { w = Math.max(8, Math.round(img.width * (maxH / img.height) / 8) * 8); h = maxH; }
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
  x.drawImage(img, 0, 0, w, h);
  const d = x.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  const bits = new Uint8Array(w * h);
  if (mode === 'sharp') {
    const t = 80 + (Number(dark) || 50) * 1.5; // 80..230: higher = more ink
    for (let i = 0; i < w * h; i++) bits[i] = g[i] < t ? 1 : 0;
    return { w, h, bits };
  }
  const push = (xx, yy, e) => { if (xx >= 0 && xx < w && yy < h) g[yy * w + xx] += e; };
  for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) {
    const i = y * w + xx; const o = g[i]; const n = o < 128 ? 0 : 255; bits[i] = n === 0 ? 1 : 0;
    const e = (o - n) / 8;
    push(xx + 1, y, e); push(xx + 2, y, e); push(xx - 1, y + 1, e); push(xx, y + 1, e); push(xx + 1, y + 1, e); push(xx, y + 2, e);
  }
  return { w, h, bits };
}

export function qrBitmap(text, paper) {
  const q = QRCode.create(clean(text) || ' ', { errorCorrectionLevel: 'M' });
  const n = q.modules.size; const quiet = 2;
  const target = paper === 80 ? 260 : 200;
  const scale = Math.max(2, Math.floor(target / (n + quiet * 2)));
  const size = (n + quiet * 2) * scale;
  const w = Math.ceil(size / 8) * 8, h = size;
  const bits = new Uint8Array(w * h);
  const off = Math.floor((w - size) / 2);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (!q.modules.get(r, c)) continue;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) bits[((r + quiet) * scale + dy) * w + off + (c + quiet) * scale + dx] = 1;
  }
  return { w, h, bits };
}

export async function prepareImages(blocks, s, logo) {
  const out = {};
  if (logo && blocks.some(b => b.t === 'logo')) { try { out.logo = await logoBitmap(logo, s.paper, s.logoWidth, s.logoMode, s.logoDark); } catch { /* bad image */ } }
  const q = blocks.find(b => b.t === 'qr');
  if (q) { try { out.qr = qrBitmap(q.data, s.paper); } catch { /* too long */ } }
  return out;
}

// ---------- ESC/POS ----------
export function encodeEscPos(blocks, imgs, s) {
  const bytes = [];
  const push = (...a) => { for (const v of a) bytes.push(v); };
  const str = t => { for (let i = 0; i < t.length; i++) bytes.push(t.charCodeAt(i) & 0x7f); };
  const dots = dotsFor(s.paper);
  const raster = bm => {
    // centre by padding to full paper width
    const totalW = Math.min(dots, Math.ceil(bm.w / 8) * 8);
    const pad = Math.floor((dots - totalW) / 2 / 8) * 8;
    const W = pad + totalW; const wb = W / 8;
    push(0x1b, 0x61, 0x00);
    const band = 96;
    for (let y0 = 0; y0 < bm.h; y0 += band) {
      const hh = Math.min(band, bm.h - y0);
      push(0x1d, 0x76, 0x30, 0x00, wb & 0xff, (wb >> 8) & 0xff, hh & 0xff, (hh >> 8) & 0xff);
      for (let y = 0; y < hh; y++) {
        for (let xb = 0; xb < wb; xb++) {
          let v = 0;
          for (let bit = 0; bit < 8; bit++) {
            const x = xb * 8 + bit - pad;
            if (x >= 0 && x < bm.w && bm.bits[(y0 + y) * bm.w + x]) v |= 0x80 >> bit;
          }
          bytes.push(v);
        }
      }
    }
  };
  push(0x1b, 0x40);          // init
  push(0x1b, 0x74, 0x00);    // code page PC437
  push(0x1b, 0x32);          // default line spacing
  for (const b of blocks) {
    if (b.t === 'logo') { if (imgs.logo) { raster(imgs.logo); push(0x0a); } continue; }
    if (b.t === 'qr') { if (imgs.qr) { raster(imgs.qr); } continue; }
    push(0x1b, 0x61, b.align === 'c' ? 1 : b.align === 'r' ? 2 : 0);
    push(0x1b, 0x45, b.bold ? 1 : 0);
    push(0x1d, 0x21, b.big ? 0x11 : b.tall ? 0x01 : 0x00);
    str(b.text); push(0x0a);
  }
  push(0x1d, 0x21, 0x00, 0x1b, 0x45, 0x00, 0x1b, 0x61, 0x00);
  push(0x1b, 0x64, Math.max(1, Math.min(8, s.feedLines ?? 3)));
  if (s.paper === 80 && s.autoCut) push(0x1d, 0x56, 0x42, 0x00);
  return new Uint8Array(bytes);
}

// ---------- canvas preview ----------
let fontReady = null;
export function ensureMonoFont() {
  if (!fontReady) fontReady = Promise.all([document.fonts.load('400 20px "JetBrains Mono"'), document.fonts.load('800 20px "JetBrains Mono"')]).catch(() => {});
  return fontReady;
}

export async function renderReceiptCanvas(blocks, imgs, s, scale = 2) {
  await ensureMonoFont();
  const dots = dotsFor(s.paper); const w = charsFor(s.paper);
  const padX = 14, padY = 22;
  const cw = dots / w;                 // dots per char
  const fs = cw / 0.6;                  // mono advance ≈ 0.6em
  const lh = Math.round(fs * 1.25);
  let H = padY * 2;
  for (const b of blocks) {
    if (b.t === 'logo') H += imgs.logo ? imgs.logo.h + 8 : 0;
    else if (b.t === 'qr') H += imgs.qr ? imgs.qr.h + 4 : 0;
    else H += b.big ? lh * 2 : b.tall ? lh * 2 : lh;
  }
  const W = dots + padX * 2;
  const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale;
  const x = c.getContext('2d'); x.scale(scale, scale);
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#141414'; x.textBaseline = 'middle';
  const drawBits = (bm, y) => {
    const ox = padX + Math.floor((dots - bm.w) / 2);
    for (let yy = 0; yy < bm.h; yy++) {
      let run = -1;
      for (let xx = 0; xx <= bm.w; xx++) {
        const on = xx < bm.w && bm.bits[yy * bm.w + xx];
        if (on && run < 0) run = xx;
        if (!on && run >= 0) { x.fillRect(ox + run, y + yy, xx - run, 1); run = -1; }
      }
    }
  };
  let y = padY;
  for (const b of blocks) {
    if (b.t === 'logo') { if (imgs.logo) { drawBits(imgs.logo, y); y += imgs.logo.h + 8; } continue; }
    if (b.t === 'qr') { if (imgs.qr) { drawBits(imgs.qr, y); y += imgs.qr.h + 4; } continue; }
    const big = b.big, tall = b.tall;
    const h = big || tall ? lh * 2 : lh;
    x.save();
    const sx = big ? 2 : 1, sy = big || tall ? 2 : 1;
    x.font = `${b.bold ? 800 : 500} ${fs}px "JetBrains Mono", monospace`;
    const textW = b.text.length * cw * sx;
    let tx = padX;
    if (b.align === 'c') tx = padX + (dots - textW) / 2; else if (b.align === 'r') tx = padX + dots - textW;
    x.translate(tx, y + h / 2); x.scale(sx, sy);
    for (let i = 0; i < b.text.length; i++) x.fillText(b.text[i], i * cw + (cw - x.measureText(b.text[i]).width) / 2, 0);
    x.restore();
    y += h;
  }
  return c;
}
