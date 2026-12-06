// v1.4: fitur tambahan — voucher, poin & saldo, opsi laundry, info pembayaran, template WA,
// anggaran, tagihan rutin, utang supplier, kalender penjualan, ulang tahun, broadcast,
// impor pelanggan, tugas harian, riwayat aktivitas, pencarian, rekap harian, cucian lama.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ticket, Gift, WashingMachine, QrCode, MessageCircle, PiggyBank, CalendarClock, Truck, CalendarDays, Cake, Megaphone, FileUp,
  ListChecks, History, Search, Send, Clock, ChevronRight, ChevronLeft, Plus, Trash2, X, Check, Camera, Calculator, ScanLine,
  Coins, Package, Users, Receipt, Wallet, ImagePlus, RotateCcw, Printer, Tag, Archive, AlertTriangle,
  Monitor, LineChart, BadgePercent, ListOrdered, UserX, MessageSquareWarning
} from 'lucide-react';
import { useStore, EXPENSE_CATS, WA_DEFAULTS, fillTpl, fmtQty, calcCart } from '../store.js';
import { nav, toast, confirmDialog, useUI } from '../ui.js';
import { rp, fmtDate, fmtDateTime, fmtTime, relDay, startOfDay, toDateInput, fromDateInput, BULAN, HARI } from '../lib/format.js';
import { fx } from '../lib/fx.js';
import { Page, Sheet, Field, MoneyInput, NumInput, Toggle, Seg, Empty } from '../components/ui.jsx';
import { pickFile, readDataUrl, readText, resizeImage } from '../lib/share.js';
import { printBlocks } from '../lib/printer.js';
import { charsFor } from '../lib/receipt.js';
import { savePhoto, getPhoto, deletePhoto, customersFromCsv, daysToBirthday, fmtBirthday, normBirthday, saleVars, evalCalc, dailyRecap } from '../lib/extras.js';
import { openWa } from './Customers.jsx';
import { roleOf } from '../lib/role.js';

const paidOf = s => (s.payments || []).reduce((a, p) => a + p.amount, 0);
const monthKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}`;
const Row = ({ title, sub, children }) => (
  <div className="row" style={{ padding: '10px 0' }}><div className="grow"><div className="bold">{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>{children}</div>
);
function Item({ icon: Icon, color = 'var(--primary)', title, sub, onClick, right }) {
  return (
    <button className="li" onClick={() => { fx('tap'); onClick(); }}>
      <div className="ic" style={{ background: `color-mix(in srgb, ${color} 14%, var(--surface))`, color }}><Icon size={22} /></div>
      <div className="grow" style={{ minWidth: 0 }}><div className="t">{title}</div>{sub && <div className="s ellipsis">{sub}</div>}</div>
      {right}<ChevronRight size={20} className="chev" />
    </button>
  );
}

// ======================================================================
// Hub
// ======================================================================
export function ExtrasHub() {
  const st = useStore(); const s = st.settings;
  const kasir = roleOf() === 'kasir';
  const stale = useStaleOrders();
  const bdays = st.customers.filter(c => { const d = daysToBirthday(c.birthday); return d != null && d <= 7; }).length;
  const openTodos = st.todos.filter(t => !todoDone(t)).length;
  const payOpen = st.payables.filter(p => !p.settledAt).reduce((a, p) => a + p.amount - (p.payments || []).reduce((x, y) => x + y.amount, 0), 0);
  return (
    <Page title="Fitur Lainnya" sub="Alat tambahan untuk usaha Anda">
      <div className="list">
        <Item icon={Search} color="var(--info)" title="Cari apa saja" sub="Produk, pelanggan, transaksi, catatan" onClick={() => nav.push('search')} />
      </div>
      <div className="section-title">Fitur keren</div>
      <div className="list">
        <Item icon={Monitor} color="var(--primary)" title="Layar pelanggan" sub="Tampilkan pesanan & total ke pembeli" onClick={() => nav.push('display')} />
        {!kasir && <Item icon={LineChart} color="var(--income)" title="Analisis usaha" sub="Perkiraan omzet, 12 bulan, produk untung & tidak laku" onClick={() => nav.push('insights')} />}
        <Item icon={BadgePercent} color="#C27C00" title="Promo otomatis & diskon grup" sub={`${st.promos.filter(p => p.active !== false).length} promo aktif`} onClick={() => nav.push('promos')} />
        <Item icon={ListOrdered} color="#1DA851" title="Daftar harga" sub="Kirim ke WA atau cetak" onClick={() => nav.push('pricelist')} />
        <Item icon={CalendarClock} color="#2F6FDB" title="Jadwal jemput rutin" sub={`${st.pickups.filter(p => p.days?.includes(new Date().getDay())).length} jadwal hari ini`} onClick={() => nav.push('pickups')} />
        <Item icon={Truck} color="#F2A93B" title="Rute antar" sub={`${st.sales.filter(x => x.delivery && x.work === 'ready' && x.status !== 'void').length} siap diantar`} onClick={() => nav.push('route')} />
        <Item icon={UserX} color="var(--expense)" title="Pelanggan lama tidak datang" sub="Sapa lagi lewat WhatsApp" onClick={() => nav.push('lost')} />
        <Item icon={MessageSquareWarning} color="#D9488F" title="Komplain pelanggan" sub={`${st.complaints.filter(c => c.status !== 'done').length} belum selesai`} onClick={() => nav.push('complaints')} />
      </div>
      <div className="section-title">Kasir & Pembayaran</div>
      <div className="list">
        <Item icon={Ticket} color="#D9488F" title="Voucher promo" sub={`${st.vouchers.filter(v => v.active !== false).length} voucher aktif`} onClick={() => nav.push('vouchers')} />
        <Item icon={Gift} color="#C27C00" title="Poin member & saldo" sub={s.pointsOn ? `1 poin tiap ${rp(s.pointEvery)} · 1 poin = ${rp(s.pointValue)}` : 'Poin belum aktif'} onClick={() => nav.push('loyalty')} />
        <Item icon={QrCode} color="var(--primary)" title="QRIS & rekening bank" sub={st.qris ? 'QRIS terpasang' : 'Tampilkan QRIS saat pembayaran'} onClick={() => nav.push('payInfo')} />
        <Item icon={MessageCircle} color="#1DA851" title="Template pesan WhatsApp" sub="Pesan siap diambil & ucapan terima kasih" onClick={() => nav.push('waTemplates')} />
      </div>
      <div className="section-title">{s.bizType === 'laundry' ? 'Laundry & Pesanan' : 'Pesanan'}</div>
      <div className="list">
        <Item icon={WashingMachine} color="#2F6FDB" title="Pilihan pewangi & layanan kilat" sub={`${(s.parfums || []).length} pewangi · kilat +${s.expressPct}%`} onClick={() => nav.push('laundryOpts')} />
        <Item icon={Archive} color="var(--expense)" title={s.bizType === 'laundry' ? 'Cucian lama belum diambil' : 'Pesanan lama belum diambil'} sub={stale.length ? `${stale.length} lewat ${s.staleDays} hari` : 'Tidak ada'} onClick={() => nav.push('stale')} />
      </div>
      <div className="section-title">Pelanggan</div>
      <div className="list">
        <Item icon={Cake} color="#D9488F" title="Ulang tahun pelanggan" sub={bdays ? `${bdays} ulang tahun minggu ini` : 'Kirim ucapan lewat WhatsApp'} onClick={() => nav.push('birthdays')} />
        <Item icon={Megaphone} color="#F2A93B" title="Kirim promo ke pelanggan" sub="Broadcast WhatsApp per grup" onClick={() => nav.push('broadcast')} />
        <Item icon={FileUp} color="#1FA3B5" title="Impor pelanggan dari CSV / Excel" sub="Pindahkan daftar pelanggan lama" onClick={() => nav.push('importCustomers')} />
      </div>
      {!kasir && <><div className="section-title">Keuangan</div>
      <div className="list">
        <Item icon={PiggyBank} color="var(--income)" title="Anggaran pengeluaran" sub="Batas belanja per kategori tiap bulan" onClick={() => nav.push('budgets')} />
        <Item icon={CalendarClock} color="#8E5BD8" title="Tagihan rutin bulanan" sub={`${st.bills.length} tagihan · sewa, listrik, internet`} onClick={() => nav.push('bills')} />
        <Item icon={Truck} color="var(--expense)" title="Utang ke supplier" sub={payOpen ? `Belum lunas ${rp(payOpen)}` : 'Tidak ada utang'} onClick={() => nav.push('payables')} />
        <Item icon={CalendarDays} color="var(--info)" title="Kalender penjualan" sub="Lihat hari ramai & sepi" onClick={() => nav.push('calendar')} />
        <Item icon={Send} color="#1DA851" title="Kirim rekap harian ke WhatsApp" sub={s.ownerPhone ? `Ke ${s.ownerPhone}` : 'Ringkasan hari ini untuk pemilik'} onClick={() => nav.push('recap')} />
      </div></>}
      <div className="section-title">Toko</div>
      <div className="list">
        <Item icon={ListChecks} color="var(--primary)" title="Tugas harian" sub={openTodos ? `${openTodos} belum selesai` : 'Semua beres'} onClick={() => nav.push('todos')} />
        {!kasir && <Item icon={History} color="var(--muted)" title="Riwayat aktivitas" sub="Siapa melakukan apa & kapan" onClick={() => nav.push('activity')} />}
      </div>
    </Page>
  );
}

// ======================================================================
// Voucher
// ======================================================================
export function Vouchers() {
  const vouchers = useStore(s => s.vouchers);
  const [edit, setEdit] = useState(null);
  const status = v => (v.active === false ? ['gray', 'Nonaktif'] : v.until && Date.now() > v.until ? ['red', 'Kedaluwarsa'] : v.maxUses && (v.used || 0) >= v.maxUses ? ['amber', 'Kuota habis'] : ['green', 'Aktif']);
  return (
    <Page title="Voucher promo" sub="Kode diskon yang bisa dipakai pelanggan" right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      {vouchers.length === 0 ? <Empty title="Belum ada voucher" text="Buat kode seperti HEMAT10 untuk diskon 10%. Kasir tinggal mengetik kodenya saat pembayaran." action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={20} /> Buat voucher</button>} /> : (
        <div className="list">{vouchers.map(v => { const [c, l] = status(v); return (
          <button key={v.id} className="li" onClick={() => setEdit(v)}>
            <div className="ic" style={{ background: 'color-mix(in srgb, #D9488F 14%, var(--surface))', color: '#D9488F' }}><Ticket size={21} /></div>
            <div className="grow" style={{ minWidth: 0 }}>
              <div className="t" style={{ fontFamily: 'JetBrains Mono, monospace' }}>{v.code}</div>
              <div className="s">{v.type === 'pct' ? `Diskon ${v.value}%` : `Potongan ${rp(v.value)}`}{v.min ? ` · min ${rp(v.min)}` : ''}{v.until ? ` · s/d ${fmtDate(v.until)}` : ''}</div>
              <div className="tiny muted">Dipakai {v.used || 0}×{v.maxUses ? ` dari ${v.maxUses}` : ''}</div>
            </div>
            <span className={'tag ' + c}>{l}</span>
          </button>); })}</div>
      )}
      <VoucherSheet v={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
function VoucherSheet({ v, onClose }) {
  const [f, setF] = useState(null);
  useEffect(() => { if (v) setF({ code: '', type: 'pct', value: 10, min: 0, until: null, maxUses: 0, active: true, ...v }); }, [v]);
  const save = () => {
    const code = f.code.trim().toUpperCase();
    if (!code || !f.value) { toast('Isi kode dan nilai voucher', { type: 'error' }); return; }
    if (useStore.getState().vouchers.some(x => x.code.toUpperCase() === code && x.id !== f.id)) { toast('Kode sudah dipakai voucher lain', { type: 'error' }); return; }
    useStore.getState().saveVoucher({ ...f, code, value: f.type === 'pct' ? Math.min(100, Number(f.value) || 0) : Number(f.value) || 0, maxUses: Number(f.maxUses) || 0 });
    fx('success'); toast(`Voucher ${code} disimpan`); onClose();
  };
  const del = async () => { if (await confirmDialog({ title: `Hapus voucher ${f.code}?`, ok: 'Hapus', danger: true })) { useStore.getState().deleteVoucher(f.id); fx('remove'); onClose(); } };
  return (
    <Sheet open={!!v} onClose={onClose} title={v?.id ? 'Ubah voucher' : 'Voucher baru'}
      footer={<div className="row gap12">{v?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={del}><Trash2 size={20} /></button>}<button className="btn primary grow lg" onClick={save}>Simpan</button></div>}>
      {f && <>
        <Field label="Kode voucher" hint="Huruf & angka, contoh HEMAT10 atau LEBARAN"><input className="input" style={{ fontFamily: 'JetBrains Mono, monospace', textTransform: 'uppercase', fontWeight: 800 }} value={f.code} onChange={e => setF({ ...f, code: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() })} placeholder="HEMAT10" /></Field>
        <Field label="Jenis potongan"><Seg value={f.type} onChange={t => setF({ ...f, type: t, value: t === 'pct' ? 10 : 5000 })} options={[{ value: 'pct', label: 'Persen (%)' }, { value: 'rp', label: 'Rupiah (Rp)' }]} /></Field>
        <Field label={f.type === 'pct' ? 'Diskon (%)' : 'Potongan (Rp)'}>{f.type === 'pct' ? <NumInput value={f.value} onChange={x => setF({ ...f, value: x })} /> : <MoneyInput value={f.value} onChange={x => setF({ ...f, value: x })} />}</Field>
        <Field label="Minimal belanja (opsional)"><MoneyInput value={f.min} onChange={x => setF({ ...f, min: x })} /></Field>
        <div className="row gap12">
          <div className="grow"><Field label="Berlaku sampai (opsional)"><input type="date" className="input" value={f.until ? toDateInput(f.until) : ''} onChange={e => setF({ ...f, until: e.target.value ? new Date(e.target.value + 'T23:59:59').getTime() : null })} /></Field></div>
          <div style={{ width: 130 }}><Field label="Kuota (0 = bebas)"><NumInput value={f.maxUses} onChange={x => setF({ ...f, maxUses: x })} /></Field></div>
        </div>
        <Row title="Voucher aktif"><Toggle on={f.active !== false} onChange={x => setF({ ...f, active: x })} /></Row>
      </>}
    </Sheet>
  );
}

// ======================================================================
// Poin & saldo settings
// ======================================================================
export function Loyalty() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const customers = useStore(st => st.customers); const deposits = useStore(st => st.deposits);
  const totalPts = customers.reduce((a, c) => a + (c.points || 0), 0);
  const totalBal = customers.reduce((a, c) => a + (c.balance || 0), 0);
  return (
    <Page title="Poin member & saldo">
      <div className="card">
        <Row title="Aktifkan poin member" sub="Pelanggan tersimpan dapat poin setiap belanja"><Toggle on={!!s.pointsOn} onChange={v => set({ pointsOn: v })} /></Row>
        {s.pointsOn && <>
          <Field label="Dapat 1 poin setiap belanja"><MoneyInput value={s.pointEvery} onChange={v => set({ pointEvery: Math.max(1000, v) })} /></Field>
          <Field label="Nilai 1 poin saat ditukar" hint={`Contoh: belanja ${rp(s.pointEvery * 10)} dapat 10 poin = potongan ${rp(10 * s.pointValue)}`}><MoneyInput value={s.pointValue} onChange={v => set({ pointValue: v })} /></Field>
        </>}
      </div>
      <div className="card mt12" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div><div className="tiny bold muted">Total poin beredar</div><div className="bold" style={{ fontSize: '1.2rem' }}>{totalPts.toLocaleString('id-ID')}</div></div>
        <div><div className="tiny bold muted">Total saldo pelanggan</div><div className="bold num" style={{ fontSize: '1.2rem' }}>{rp(totalBal)}</div></div>
      </div>
      <div className="small muted mt12" style={{ lineHeight: 1.5 }}>Saldo (deposit) diisi dari halaman pelanggan → <b>Isi saldo</b>. Saat bayar, pilih metode <b>Saldo</b>. Cocok untuk paket langganan laundry.</div>
      {deposits.length > 0 && <>
        <div className="section-title">Riwayat isi saldo</div>
        <div className="list">{deposits.slice(0, 50).map(d => (
          <div key={d.id} className="li"><div className="ic" style={{ background: 'var(--income-soft)', color: 'var(--income)' }}><Wallet size={20} /></div>
            <div className="grow"><div className="t">{d.name}</div><div className="s">{fmtDateTime(d.date)} · saldo jadi {rp(d.after)}</div></div>
            <span className={'bold num ' + (d.amount > 0 ? 'green' : 'red')}>{d.amount > 0 ? '+' : ''}{rp(d.amount)}</span></div>))}</div>
      </>}
    </Page>
  );
}
export function TopUpSheet({ customer, onClose }) {
  const [amt, setAmt] = useState(0); const [m, setM] = useState('cash'); const [mode, setMode] = useState('in');
  useEffect(() => { if (customer) { setAmt(0); setM('cash'); setMode('in'); } }, [customer?.id]);
  const save = () => {
    const v = mode === 'in' ? amt : -Math.min(amt, customer.balance || 0);
    useStore.getState().topUp(customer.id, v, m); fx('cash'); toast(mode === 'in' ? `Saldo ${customer.name} +${rp(amt)}` : 'Saldo dikembalikan'); onClose();
  };
  return (
    <Sheet open={!!customer} onClose={onClose} title={`Saldo ${customer?.name || ''}`} footer={<button className="btn primary block lg" disabled={!amt} onClick={save}><Check size={20} /> Simpan</button>}>
      {customer && <>
        <div className="card flat row" style={{ justifyContent: 'space-between' }}><span className="bold">Saldo sekarang</span><span className="bold num" style={{ fontSize: '1.2rem' }}>{rp(customer.balance || 0)}</span></div>
        <div className="mt12"><Seg value={mode} onChange={setMode} options={[{ value: 'in', label: 'Isi saldo' }, { value: 'out', label: 'Kembalikan uang' }]} /></div>
        <div className="mt12"><Field label="Jumlah"><MoneyInput value={amt} onChange={setAmt} big /></Field></div>
        {mode === 'in' && <div className="row gap8" style={{ flexWrap: 'wrap', marginTop: -4, marginBottom: 12 }}>{[50000, 100000, 200000, 500000].map(v => <button key={v} className={'chip' + (amt === v ? ' on' : '')} onClick={() => setAmt(v)}>{rp(v)}</button>)}</div>}
        <Field label={mode === 'in' ? 'Diterima dengan' : 'Dikembalikan dengan'}><Seg value={m} onChange={setM} options={[{ value: 'cash', label: 'Tunai' }, { value: 'qris', label: 'QRIS' }, { value: 'transfer', label: 'Transfer' }]} /></Field>
      </>}
    </Sheet>
  );
}

// ======================================================================
// Opsi laundry
// ======================================================================
export function LaundryOpts() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const [nw, setNw] = useState('');
  const list = s.parfums || [];
  return (
    <Page title={s.bizType === 'laundry' ? 'Pewangi & layanan kilat' : 'Opsi pesanan'}>
      <div className="section-title" style={{ marginTop: 0 }}>Pilihan pewangi</div>
      <div className="card">
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {list.map(p => <span key={p} className="chip on" style={{ paddingRight: 6 }}>{p}<button onClick={() => set({ parfums: list.filter(x => x !== p) })} style={{ marginLeft: 4, display: 'grid' }}><X size={15} /></button></span>)}
        </div>
        <div className="row gap8 mt12">
          <input className="input" value={nw} onChange={e => setNw(e.target.value)} placeholder="Tambah pewangi, misal Vanila" />
          <button className="btn primary sm" style={{ height: 54 }} onClick={() => { const v = nw.trim(); if (!v || list.includes(v)) return; set({ parfums: [...list, v] }); setNw(''); fx('success'); }}>Tambah</button>
        </div>
        <div className="tiny muted mt8">Dipilih di kasir & tercetak di nota. Hapus semua kalau tidak dipakai.</div>
      </div>
      <div className="section-title">Layanan kilat / ekspres</div>
      <div className="card">
        <Field label={`Biaya tambahan kilat: ${s.expressPct}%`} hint="Saat kasir menyalakan Kilat, total ditambah persen ini dan selesai hari ini">
          <input type="range" min="0" max="200" step="5" value={s.expressPct} onChange={e => set({ expressPct: Number(e.target.value) })} style={{ width: '100%', accentColor: 'var(--primary)', height: 32 }} />
        </Field>
      </div>
      <div className="section-title">Pengingat belum diambil</div>
      <div className="card">
        <Field label={`Ingatkan jika siap diambil lebih dari ${s.staleDays} hari`}><Seg value={s.staleDays} onChange={v => set({ staleDays: v })} options={[{ value: 2, label: '2 hari' }, { value: 3, label: '3 hari' }, { value: 7, label: '7 hari' }, { value: 14, label: '14 hari' }]} /></Field>
      </div>
      <div className="small muted mt12" style={{ lineHeight: 1.5 }}>Minimal order (misal minimal 3 kg) dan lama pengerjaan per layanan diatur di halaman ubah produk.</div>
    </Page>
  );
}

// ======================================================================
// QRIS & rekening
// ======================================================================
export function PayInfo() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings); const qris = useStore(st => st.qris);
  const pickQris = async () => {
    const f = await pickFile('image/*'); if (!f) return;
    try { const d = await readDataUrl(f); useStore.getState().setQris(await resizeImage(d, 900)); fx('success'); toast('Gambar QRIS dipasang'); }
    catch { toast('Gambar tidak bisa dibuka', { type: 'error' }); }
  };
  return (
    <Page title="QRIS & rekening bank">
      <div className="section-title" style={{ marginTop: 0 }}>Gambar QRIS toko</div>
      <div className="card" style={{ textAlign: 'center' }}>
        {qris ? <img src={qris} alt="QRIS" style={{ maxWidth: '100%', maxHeight: 320, borderRadius: 12, background: '#fff' }} /> : <div className="muted small" style={{ padding: 20 }}><QrCode size={48} color="var(--line)" /><div className="mt8">Foto / screenshot QRIS dari bank atau dompet digital Anda</div></div>}
        <div className="row gap8 mt12">
          <button className="btn soft grow" onClick={pickQris}><ImagePlus size={19} /> {qris ? 'Ganti QRIS' : 'Pilih gambar QRIS'}</button>
          {qris && <button className="btn ghost" style={{ color: 'var(--expense)' }} onClick={() => { useStore.getState().setQris(null); fx('remove'); }}><Trash2 size={19} /></button>}
        </div>
        <div className="tiny muted mt8">Muncul besar di layar saat memilih bayar QRIS, tinggal tunjukkan ke pelanggan.</div>
      </div>
      <div className="section-title">Rekening untuk transfer</div>
      <div className="card">
        <Field label="Info rekening" hint="Satu rekening per baris"><textarea className="input" style={{ minHeight: 90 }} value={s.bankInfo} onChange={e => set({ bankInfo: e.target.value })} placeholder={'BCA 1234567890 a.n. Disha\nDANA 0812xxxx a.n. Disha'} /></Field>
        <Row title="Cetak rekening di nota" sub="Muncul di nota yang belum lunas / bayar transfer"><Toggle on={s.bankOnReceipt !== false} onChange={v => set({ bankOnReceipt: v })} /></Row>
        <Row title="Cap LUNAS / BELUM LUNAS di nota" sub="Tulisan besar supaya jelas statusnya"><Toggle on={s.stampOn !== false} onChange={v => set({ stampOn: v })} /></Row>
      </div>
    </Page>
  );
}

// ======================================================================
// Template WA
// ======================================================================
export function WaTemplates() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const sample = { no: 'LDR-261206-0001', customer: 'Bu Komang', total: 45500, status: 'debt', payments: [{ amount: 20000 }], rack: 'A3', due: Date.now() + 2 * 864e5, date: Date.now() };
  const vars = saleVars(sample, s);
  const T = ({ k, label, def }) => (
    <div className="card mt12">
      <Field label={label}><textarea className="input" style={{ minHeight: 110 }} value={s[k] || def} onChange={e => set({ [k]: e.target.value })} /></Field>
      <div className="tiny muted">Contoh hasil:</div>
      <div className="small" style={{ background: '#DCF8C6', color: '#111', borderRadius: 12, padding: '10px 12px', marginTop: 6, lineHeight: 1.45 }}>{fillTpl(s[k] || def, vars)}</div>
      {s[k] && <button className="btn ghost sm mt8" onClick={() => set({ [k]: '' })}><RotateCcw size={16} /> Kembalikan bawaan</button>}
    </div>
  );
  return (
    <Page title="Template pesan WhatsApp">
      <div className="small muted" style={{ lineHeight: 1.5 }}>Kata dalam kurung kurawal diganti otomatis: <b>{'{nama} {toko} {no} {total} {sisa} {bayar} {rak} {selesai} {jenis} {tanggal}'}</b></div>
      <T k="waReadyTpl" label={s.bizType === 'laundry' ? 'Pesan cucian siap diambil' : 'Pesan pesanan siap'} def={WA_DEFAULTS.ready} />
      <T k="waNotaTpl" label="Pesan kirim nota / terima kasih" def={WA_DEFAULTS.nota} />
    </Page>
  );
}

// ======================================================================
// Anggaran
// ======================================================================
export function Budgets() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings); const finance = useStore(st => st.finance);
  const now = new Date(); const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime(); const to = new Date(now.getFullYear(), now.getMonth() + 1, 1).getTime();
  const used = useMemo(() => { const m = {}; finance.forEach(f => { if (f.type === 'out' && f.date >= from && f.date < to) m[f.cat] = (m[f.cat] || 0) + f.amount; }); return m; }, [finance]);
  const budgets = s.budgets || {};
  const [edit, setEdit] = useState(null); const [val, setVal] = useState(0);
  const totalB = Object.values(budgets).reduce((a, b) => a + b, 0); const totalU = Object.keys(budgets).reduce((a, k) => a + (used[k] || 0), 0);
  return (
    <Page title="Anggaran pengeluaran" sub={`${BULAN[now.getMonth()]} ${now.getFullYear()}`}>
      {totalB > 0 && <div className="card"><div className="row" style={{ justifyContent: 'space-between' }}><span className="bold">Total terpakai</span><span className="bold num">{rp(totalU)} / {rp(totalB)}</span></div><Bar pct={totalU / totalB} /></div>}
      <div className="list mt12">{EXPENSE_CATS.map(c => {
        const b = budgets[c.id] || 0; const u = used[c.id] || 0; const pct = b ? u / b : 0;
        return (
          <button key={c.id} className="li" onClick={() => { setEdit(c); setVal(b); }} style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="row"><span style={{ fontSize: 22 }}>{c.emoji}</span><span className="grow bold">{c.name}</span><span className="small num muted">{rp(u)}{b ? ` / ${rp(b)}` : ''}</span></div>
            {b > 0 ? <><Bar pct={pct} />{pct >= 1 ? <div className="tiny bold red">Lewat anggaran {rp(u - b)}</div> : pct >= 0.8 ? <div className="tiny bold" style={{ color: '#C27C00' }}>Hampir habis · sisa {rp(b - u)}</div> : <div className="tiny muted">Sisa {rp(b - u)}</div>}</> : <div className="tiny muted">Ketuk untuk pasang anggaran</div>}
          </button>);
      })}</div>
      <Sheet open={!!edit} onClose={() => setEdit(null)} title={`Anggaran ${edit?.name || ''}`} footer={<div className="row gap12"><button className="btn outline" onClick={() => { const b = { ...budgets }; delete b[edit.id]; set({ budgets: b }); setEdit(null); }}>Hapus</button><button className="btn primary grow lg" onClick={() => { set({ budgets: { ...budgets, [edit.id]: val } }); fx('success'); setEdit(null); }}>Simpan</button></div>}>
        <Field label="Batas per bulan"><MoneyInput value={val} onChange={setVal} big /></Field>
      </Sheet>
    </Page>
  );
}
const Bar = ({ pct }) => <div style={{ height: 8, borderRadius: 4, background: 'var(--bg2)', overflow: 'hidden', margin: '8px 0 4px' }}><div style={{ width: `${Math.min(100, pct * 100)}%`, height: '100%', background: pct >= 1 ? 'var(--expense)' : pct >= 0.8 ? 'var(--accent)' : 'var(--income)' }} /></div>;
export function budgetWarning(st, cat, adding = 0) {
  const b = st.settings.budgets?.[cat]; if (!b) return '';
  const now = new Date(); const from = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const u = st.finance.filter(f => f.type === 'out' && f.cat === cat && f.date >= from).reduce((a, f) => a + f.amount, 0) + adding;
  return u > b ? `Lewat anggaran bulan ini ${rp(u - b)}` : u > b * 0.8 ? `Anggaran hampir habis, sisa ${rp(b - u)}` : '';
}

// ======================================================================
// Tagihan rutin
// ======================================================================
export function Bills() {
  const bills = useStore(s => s.bills);
  const [edit, setEdit] = useState(null);
  const key = monthKey(); const today = new Date().getDate();
  const sorted = [...bills].sort((a, b) => (a.day || 1) - (b.day || 1));
  const record = async b => {
    if (!(await confirmDialog({ title: `Catat ${b.name}?`, message: `Dicatat sebagai pengeluaran ${rp(b.amount)} hari ini.`, ok: 'Catat' }))) return;
    useStore.getState().recordBill(b.id); fx('cash'); toast(`${b.name} dicatat`);
  };
  return (
    <Page title="Tagihan rutin" sub="Pengeluaran yang datang setiap bulan" right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      {bills.length === 0 ? <Empty title="Belum ada tagihan rutin" text="Contoh: sewa tempat, listrik, internet, gaji karyawan. Nanti tinggal ketuk Catat setiap bulan." action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={20} /> Tambah tagihan</button>} /> : (
        <div className="list">{sorted.map(b => {
          const done = b.paid?.[key]; const late = !done && today > (b.day || 1); const soon = !done && !late && (b.day || 1) - today <= 3;
          return (
            <div key={b.id} className="li">
              <button className="grow row" style={{ textAlign: 'left', gap: 12, minWidth: 0 }} onClick={() => setEdit(b)}>
                <div className="ic" style={{ background: 'color-mix(in srgb, #8E5BD8 14%, var(--surface))', color: '#8E5BD8' }}><CalendarClock size={21} /></div>
                <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{b.name}</div><div className="s">{rp(b.amount)} · tiap tgl {b.day || 1}</div>
                  {done ? <div className="tiny bold green">✓ Sudah dicatat bulan ini</div> : late ? <div className="tiny bold red">Lewat jatuh tempo</div> : soon ? <div className="tiny bold" style={{ color: '#C27C00' }}>Segera jatuh tempo</div> : null}</div>
              </button>
              {!done && <button className="btn sm primary" onClick={() => record(b)}>Catat</button>}
            </div>);
        })}</div>
      )}
      <BillSheet b={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
function BillSheet({ b, onClose }) {
  const [f, setF] = useState(null);
  useEffect(() => { if (b) setF({ name: '', amount: 0, day: 1, cat: 'sewa', ...b }); }, [b]);
  return (
    <Sheet open={!!b} onClose={onClose} title={b?.id ? 'Ubah tagihan' : 'Tagihan baru'}
      footer={<div className="row gap12">{b?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={() => { useStore.getState().deleteBill(b.id); onClose(); }}><Trash2 size={20} /></button>}
        <button className="btn primary grow lg" disabled={!f?.name?.trim() || !f?.amount} onClick={() => { useStore.getState().saveBill({ ...f, name: f.name.trim(), day: Math.min(28, Math.max(1, Number(f.day) || 1)) }); fx('success'); onClose(); }}>Simpan</button></div>}>
      {f && <>
        <Field label="Nama tagihan"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Contoh: Sewa ruko" /></Field>
        <Field label="Jumlah per bulan"><MoneyInput value={f.amount} onChange={v => setF({ ...f, amount: v })} /></Field>
        <Field label="Jatuh tempo tanggal"><NumInput value={f.day} onChange={v => setF({ ...f, day: v })} /></Field>
        <Field label="Kategori pengeluaran"><div className="row gap8" style={{ flexWrap: 'wrap' }}>{EXPENSE_CATS.map(c => <button key={c.id} className={'chip' + (f.cat === c.id ? ' on' : '')} onClick={() => setF({ ...f, cat: c.id })}>{c.emoji} {c.name}</button>)}</div></Field>
      </>}
    </Sheet>
  );
}

// ======================================================================
// Utang supplier
// ======================================================================
export function Payables() {
  const payables = useStore(s => s.payables);
  const [edit, setEdit] = useState(null); const [pay, setPay] = useState(null); const [tab, setTab] = useState('open');
  const left = p => p.amount - (p.payments || []).reduce((a, x) => a + x.amount, 0);
  const list = payables.filter(p => (tab === 'open' ? !p.settledAt : p.settledAt));
  const total = payables.filter(p => !p.settledAt).reduce((a, p) => a + left(p), 0);
  return (
    <Page title="Utang ke supplier" sub={total ? `Belum lunas ${rp(total)}` : 'Semua lunas'} right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      <Seg value={tab} onChange={setTab} options={[{ value: 'open', label: 'Belum lunas' }, { value: 'done', label: 'Lunas' }]} />
      <div className="mt12">{list.length === 0 ? <Empty title={tab === 'open' ? 'Tidak ada utang' : 'Belum ada yang lunas'} text="Catat belanja bahan yang belum dibayar ke supplier supaya tidak lupa." /> : (
        <div className="list">{list.map(p => {
          const late = !p.settledAt && p.due && p.due < Date.now();
          return (
            <div key={p.id} className="li">
              <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setEdit(p)}>
                <div className="t ellipsis">{p.supplier}</div>
                <div className="s">{p.note ? p.note + ' · ' : ''}{fmtDate(p.date)}{p.due ? ` · tempo ${fmtDate(p.due)}` : ''}</div>
                <div className={'small bold num ' + (late ? 'red' : '')}>{p.settledAt ? `Lunas ${rp(p.amount)}` : `Sisa ${rp(left(p))} dari ${rp(p.amount)}`}{late ? ' · lewat tempo' : ''}</div>
              </button>
              {!p.settledAt && <button className="btn sm accent" onClick={() => setPay(p)}>Bayar</button>}
            </div>);
        })}</div>
      )}</div>
      <PayableSheet p={edit} onClose={() => setEdit(null)} />
      <PayPayableSheet p={pay} left={pay ? left(pay) : 0} onClose={() => setPay(null)} />
    </Page>
  );
}
function PayableSheet({ p, onClose }) {
  const [f, setF] = useState(null);
  useEffect(() => { if (p) setF({ supplier: '', amount: 0, note: '', due: null, ...p }); }, [p]);
  return (
    <Sheet open={!!p} onClose={onClose} title={p?.id ? 'Ubah utang' : 'Catat utang baru'}
      footer={<div className="row gap12">{p?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={async () => { if (await confirmDialog({ title: 'Hapus catatan utang?', ok: 'Hapus', danger: true })) { useStore.getState().deletePayable(p.id); onClose(); } }}><Trash2 size={20} /></button>}
        <button className="btn primary grow lg" disabled={!f?.supplier?.trim() || !f?.amount} onClick={() => { useStore.getState().savePayable({ ...f, supplier: f.supplier.trim() }); fx('success'); onClose(); }}>Simpan</button></div>}>
      {f && <>
        <Field label="Supplier / toko"><input className="input" value={f.supplier} onChange={e => setF({ ...f, supplier: e.target.value })} placeholder="Contoh: Toko Sabun Jaya" /></Field>
        <Field label="Jumlah utang"><MoneyInput value={f.amount} onChange={v => setF({ ...f, amount: v })} /></Field>
        <Field label="Untuk apa (opsional)"><input className="input" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="Deterjen 20 kg, plastik" /></Field>
        <Field label="Jatuh tempo (opsional)"><input type="date" className="input" value={f.due ? toDateInput(f.due) : ''} onChange={e => setF({ ...f, due: e.target.value ? fromDateInput(e.target.value) : null })} /></Field>
      </>}
    </Sheet>
  );
}
function PayPayableSheet({ p, left, onClose }) {
  const [amt, setAmt] = useState(0); const [exp, setExp] = useState(true);
  useEffect(() => { if (p) { setAmt(left); setExp(true); } }, [p?.id]);
  return (
    <Sheet open={!!p} onClose={onClose} title={`Bayar ke ${p?.supplier || ''}`} footer={<button className="btn primary block lg" disabled={!amt} onClick={() => { useStore.getState().payPayable(p.id, Math.min(amt, left), exp); fx('cash'); toast(amt >= left ? 'Utang lunas 🎉' : 'Pembayaran dicatat'); onClose(); }}><Check size={20} /> Simpan pembayaran</button>}>
      {p && <>
        <div className="card flat row" style={{ justifyContent: 'space-between' }}><span>Sisa utang</span><span className="bold num">{rp(left)}</span></div>
        <div className="mt12"><Field label="Dibayar sekarang"><MoneyInput value={amt} onChange={v => setAmt(Math.min(v, left))} big /></Field></div>
        <Row title="Catat sebagai pengeluaran" sub="Masuk ke Keuangan (kategori Belanja Bahan)"><Toggle on={exp} onChange={setExp} /></Row>
      </>}
    </Sheet>
  );
}

// ======================================================================
// Kalender penjualan
// ======================================================================
export function SalesCalendar() {
  const sales = useStore(s => s.sales);
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1).getTime(); });
  const [pick, setPick] = useState(null);
  const d0 = new Date(m); const days = new Date(d0.getFullYear(), d0.getMonth() + 1, 0).getDate(); const lead = (d0.getDay() + 6) % 7;
  const per = useMemo(() => {
    const a = Array.from({ length: days }, () => ({ omzet: 0, count: 0 }));
    const end = new Date(d0.getFullYear(), d0.getMonth() + 1, 1).getTime();
    sales.forEach(x => { if (x.status !== 'void' && x.date >= m && x.date < end) { const i = new Date(x.date).getDate() - 1; a[i].omzet += x.total; a[i].count++; } });
    return a;
  }, [sales, m]);
  const max = Math.max(1, ...per.map(p => p.omzet)); const total = per.reduce((a, p) => a + p.omzet, 0);
  const best = per.reduce((b, p, i) => (p.omzet > per[b].omzet ? i : b), 0);
  const active = per.filter(p => p.count).length;
  const shift = n => { const d = new Date(m); setM(new Date(d.getFullYear(), d.getMonth() + n, 1).getTime()); setPick(null); };
  return (
    <Page title="Kalender penjualan">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="icon-btn solid" onClick={() => shift(-1)}><ChevronLeft size={22} /></button>
        <div className="bold" style={{ fontSize: '1.1rem' }}>{BULAN[d0.getMonth()]} {d0.getFullYear()}</div>
        <button className="icon-btn solid" onClick={() => shift(1)}><ChevronRight size={22} /></button>
      </div>
      <div className="card mt12" style={{ padding: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
          {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map(h => <div key={h} className="tiny bold muted" style={{ textAlign: 'center', paddingBottom: 4 }}>{h}</div>)}
          {Array.from({ length: lead }).map((_, i) => <div key={'e' + i} />)}
          {per.map((p, i) => { const a = p.omzet / max; const on = pick === i; const isToday = startOfDay() === new Date(d0.getFullYear(), d0.getMonth(), i + 1).getTime(); return (
            <button key={i} onClick={() => { fx('tap'); setPick(i); }} style={{ aspectRatio: '1', borderRadius: 10, background: p.omzet ? `color-mix(in srgb, var(--primary) ${Math.round(15 + a * 75)}%, var(--surface))` : 'var(--bg2)', color: a > 0.55 ? '#fff' : 'var(--text)', fontWeight: 800, fontSize: '.85rem', outline: on ? '2.5px solid var(--accent)' : isToday ? '2px solid var(--text)' : 'none' }}>{i + 1}</button>); })}
        </div>
      </div>
      {pick != null && <div className="card mt12"><div className="bold">{HARI[new Date(d0.getFullYear(), d0.getMonth(), pick + 1).getDay()]}, {pick + 1} {BULAN[d0.getMonth()]}</div><div className="row mt8" style={{ justifyContent: 'space-between' }}><span className="muted">{per[pick].count} transaksi</span><span className="bold num" style={{ fontSize: '1.2rem' }}>{rp(per[pick].omzet)}</span></div></div>}
      <div className="card mt12" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <div><div className="tiny bold muted">Total bulan ini</div><div className="bold num">{rp(total)}</div></div>
        <div><div className="tiny bold muted">Rata-rata per hari buka</div><div className="bold num">{rp(active ? Math.round(total / active) : 0)}</div></div>
        <div><div className="tiny bold muted">Hari terbaik</div><div className="bold">{per[best].omzet ? `Tgl ${best + 1} · ${rp(per[best].omzet)}` : '—'}</div></div>
        <div><div className="tiny bold muted">Hari ada penjualan</div><div className="bold">{active} dari {days}</div></div>
      </div>
      <div className="tiny muted mt8">Semakin gelap warnanya, semakin besar penjualan hari itu.</div>
    </Page>
  );
}

// ======================================================================
// Ulang tahun
// ======================================================================
export function Birthdays() {
  const customers = useStore(s => s.customers); const store = useStore(s => s.settings.storeName);
  const list = customers.map(c => ({ c, d: daysToBirthday(c.birthday) })).filter(x => x.d != null).sort((a, b) => a.d - b.d);
  const greet = c => openWa(c.phone, `Selamat ulang tahun ${c.name}! 🎂🎉 Semoga sehat, bahagia & lancar rezekinya. Salam hangat dari ${store} 🙏`);
  return (
    <Page title="Ulang tahun pelanggan">
      {list.length === 0 ? <Empty title="Belum ada tanggal ulang tahun" text="Isi tanggal ulang tahun di data pelanggan (Menu → Pelanggan → ubah data)." /> : (
        <div className="list">{list.map(({ c, d }) => (
          <div key={c.id} className="li">
            <div className="ic" style={{ background: d === 0 ? '#D9488F' : 'color-mix(in srgb, #D9488F 14%, var(--surface))', color: d === 0 ? '#fff' : '#D9488F' }}><Cake size={21} /></div>
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push('customer', { id: c.id })}>
              <div className="t ellipsis">{c.name}</div><div className="s">{fmtBirthday(c.birthday)} · {d === 0 ? 'HARI INI 🎉' : d === 1 ? 'besok' : `${d} hari lagi`}</div>
            </button>
            {c.phone && <button className="btn sm" style={{ background: '#25D366', color: '#fff' }} onClick={() => greet(c)}><MessageCircle size={17} /> Ucapkan</button>}
          </div>))}</div>
      )}
    </Page>
  );
}

// ======================================================================
// Broadcast promo
// ======================================================================
export function Broadcast() {
  const customers = useStore(s => s.customers); const s = useStore(st => st.settings);
  const [group, setGroup] = useState('all');
  const [msg, setMsg] = useState(`Halo {nama}! Ada promo spesial dari ${s.storeName} minggu ini 🎉 `);
  const [sent, setSent] = useState({});
  const groups = [...new Set([...(s.custGroups || []), ...customers.map(c => c.group).filter(Boolean)])];
  const list = customers.filter(c => c.phone && (group === 'all' || c.group === group));
  const send = c => { setSent(x => ({ ...x, [c.id]: true })); openWa(c.phone, fillTpl(msg, { nama: c.name, toko: s.storeName })); };
  return (
    <Page title="Kirim promo ke pelanggan" sub={`${list.length} pelanggan punya no. WA`}>
      <Field label="Kirim ke"><div className="row gap8" style={{ flexWrap: 'wrap' }}>
        <button className={'chip' + (group === 'all' ? ' on' : '')} onClick={() => setGroup('all')}>Semua</button>
        {groups.map(g => <button key={g} className={'chip' + (group === g ? ' on' : '')} onClick={() => setGroup(g)}>{g}</button>)}
      </div></Field>
      <Field label="Isi pesan" hint="{nama} diganti nama pelanggan"><textarea className="input" style={{ minHeight: 110 }} value={msg} onChange={e => setMsg(e.target.value)} /></Field>
      <div className="small muted" style={{ marginBottom: 10 }}>WhatsApp tidak mengizinkan kirim massal otomatis, jadi ketuk <b>Kirim</b> satu per satu. Yang sudah dikirim diberi tanda ✓.</div>
      {list.length === 0 ? <Empty title="Tidak ada pelanggan dengan no. WA" /> : (
        <div className="list">{list.map(c => (
          <div key={c.id} className="li">
            <div className="ic" style={{ background: 'var(--primary-soft)', color: 'var(--primary)', fontWeight: 800 }}>{c.name.slice(0, 1).toUpperCase()}</div>
            <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{c.name}</div><div className="s">{c.phone}{c.group ? ` · ${c.group}` : ''}</div></div>
            {sent[c.id] ? <span className="tag green"><Check size={13} /> Terkirim</span> : <button className="btn sm" style={{ background: '#25D366', color: '#fff' }} onClick={() => send(c)}><Send size={16} /> Kirim</button>}
          </div>))}</div>
      )}
    </Page>
  );
}

// ======================================================================
// Impor pelanggan
// ======================================================================
export function ImportCustomers() {
  const [rows, setRows] = useState(null);
  const load = async () => {
    const f = await pickFile('.csv,text/csv,text/plain'); if (!f) return;
    try { const r = customersFromCsv(await readText(f)); if (!r.length) { toast('Tidak ada data pelanggan di file', { type: 'error' }); return; } setRows(r); fx('success'); }
    catch { toast('File tidak bisa dibaca', { type: 'error' }); }
  };
  const go = () => { const r = useStore.getState().importCustomers(rows); fx('success'); toast(`${r.added} pelanggan baru, ${r.updated} diperbarui`); setRows(null); nav.pop(); };
  return (
    <Page title="Impor pelanggan" footer={rows ? <button className="btn primary block lg" onClick={go}><Check size={20} /> Impor {rows.length} pelanggan</button> : null}>
      <div className="card">
        <div className="bold">Siapkan file CSV</div>
        <div className="small muted mt8" style={{ lineHeight: 1.5 }}>Dari Excel / Google Sheets: <b>File → Simpan sebagai / Download → CSV</b>. Baris pertama berisi judul kolom:</div>
        <div className="small mt8" style={{ fontFamily: 'JetBrains Mono, monospace', background: 'var(--bg2)', padding: 10, borderRadius: 10, overflowX: 'auto' }}>Nama,No HP,Alamat,Grup,Ulang tahun,Catatan<br />Bu Komang,0812...,Jl. Melati 3,Member,17/05,</div>
        <div className="tiny muted mt8">Hanya kolom Nama yang wajib. Pelanggan dengan nama / no. HP sama akan diperbarui, bukan dobel.</div>
        <button className="btn soft block mt12" onClick={load}><FileUp size={20} /> Pilih file CSV</button>
      </div>
      {rows && <>
        <div className="section-title">Pratinjau ({rows.length})</div>
        <div className="list">{rows.slice(0, 50).map((r, i) => <div key={i} className="li"><div className="grow"><div className="t">{r.name}</div><div className="s">{[r.phone, r.address, r.group, r.birthday && 'ultah ' + fmtBirthday(r.birthday)].filter(Boolean).join(' · ') || '—'}</div></div></div>)}</div>
        {rows.length > 50 && <div className="tiny muted mt8">…dan {rows.length - 50} lainnya</div>}
      </>}
    </Page>
  );
}

// ======================================================================
// Tugas harian
// ======================================================================
export const todoDone = t => (t.daily ? t.done && startOfDay(t.done) === startOfDay() : !!t.done);
export function Todos() {
  const todos = useStore(s => s.todos);
  const [txt, setTxt] = useState(''); const [daily, setDaily] = useState(true);
  const add = () => { const t = txt.trim(); if (!t) return; useStore.getState().saveTodo({ text: t, daily }); setTxt(''); fx('add'); };
  const list = [...todos].sort((a, b) => (todoDone(a) ? 1 : 0) - (todoDone(b) ? 1 : 0));
  const left = todos.filter(t => !todoDone(t)).length;
  return (
    <Page title="Tugas harian" sub={todos.length ? `${left} belum selesai` : 'Daftar pekerjaan toko'}>
      <div className="card">
        <div className="row gap8"><input className="input" value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} placeholder="Contoh: Cek stok deterjen" /><button className="btn primary sm" style={{ height: 54 }} onClick={add}><Plus size={20} /></button></div>
        <Row title="Ulangi setiap hari" sub="Centang kembali kosong besok pagi"><Toggle on={daily} onChange={setDaily} /></Row>
      </div>
      {list.length > 0 && <div className="list mt12">{list.map(t => { const done = todoDone(t); return (
        <div key={t.id} className="li">
          <button onClick={() => { fx(done ? 'tap' : 'success'); useStore.getState().toggleTodo(t.id); }} style={{ width: 30, height: 30, borderRadius: 10, border: '2.5px solid ' + (done ? 'var(--income)' : 'var(--line)'), background: done ? 'var(--income)' : 'transparent', display: 'grid', placeItems: 'center', flex: 'none' }}>{done && <Check size={18} color="#fff" />}</button>
          <div className="grow" style={{ minWidth: 0 }}><div className="t" style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.55 : 1 }}>{t.text}</div>{t.daily && <div className="tiny muted">Setiap hari</div>}</div>
          <button className="icon-btn" onClick={() => { useStore.getState().deleteTodo(t.id); fx('remove'); }}><Trash2 size={18} color="var(--muted)" /></button>
        </div>); })}</div>}
    </Page>
  );
}

// ======================================================================
// Riwayat aktivitas
// ======================================================================
const ACT_ICON = { void: Receipt, harga: Tag, produk: Package, saldo: Wallet, poin: Gift, voucher: Ticket, utang: Truck, kasir: Coins, pelanggan: Users };
export function Activity() {
  const activity = useStore(s => s.activity);
  return (
    <Page title="Riwayat aktivitas" sub="Catatan perubahan penting">
      {activity.length === 0 ? <Empty title="Belum ada aktivitas" text="Pembatalan transaksi, ubah harga, hapus produk, isi saldo, dan tutup kasir akan tercatat di sini." /> : (
        <div className="list">{activity.map(a => { const I = ACT_ICON[a.type] || History; return (
          <div key={a.id} className="li"><div className="ic" style={{ background: 'var(--bg2)', color: 'var(--muted)' }}><I size={20} /></div>
            <div className="grow" style={{ minWidth: 0 }}><div className="t" style={{ fontWeight: 700 }}>{a.text}</div><div className="s">{relDay(a.date)} {fmtTime(a.date)}{a.who ? ` · ${a.who}` : ''}</div></div></div>); })}</div>
      )}
    </Page>
  );
}

// ======================================================================
// Pencarian global
// ======================================================================
export function GlobalSearch() {
  const st = useStore();
  const ui = useUI();
  const archLocked = st.settings.pin && st.settings.lock?.history && !(ui.unlocked && Date.now() - ui.unlockedAt < 10 * 60 * 1000);
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const res = useMemo(() => {
    if (t.length < 2) return null;
    const digits = t.replace(/\D/g, '');
    return {
      products: st.products.filter(p => p.name.toLowerCase().includes(t) || (p.sku || '').toLowerCase().includes(t)).slice(0, 8),
      customers: st.customers.filter(c => c.name.toLowerCase().includes(t) || (digits.length >= 3 && (c.phone || '').replace(/\D/g, '').includes(digits))).slice(0, 8),
      sales: st.sales.filter(x => x.no.toLowerCase().includes(t) || (x.customer || '').toLowerCase().includes(t) || (x.note || '').toLowerCase().includes(t) || x.items.some(i => i.name.toLowerCase().includes(t))).slice(0, 12),
      finance: st.finance.filter(f => (f.note || '').toLowerCase().includes(t)).slice(0, 8)
    };
  }, [t, st.products, st.customers, st.sales, st.finance]);
  const none = res && !res.products.length && !res.customers.length && !res.sales.length && !res.finance.length;
  const H = ({ children }) => <div className="section-title">{children}</div>;
  return (
    <Page title="Cari">
      <div className="search"><Search size={20} /><input className="input" autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Nama, no. nota, no. HP, barang…" />
        {q && <button onClick={() => setQ('')} style={{ position: 'absolute', right: 12, top: 13 }}><X size={20} color="var(--muted)" /></button>}</div>
      {!res && <div className="muted small mt16" style={{ textAlign: 'center' }}>Ketik minimal 2 huruf</div>}
      {none && <Empty title={`Tidak ada hasil untuk “${q}”`} />}
      {res?.customers.length > 0 && <><H>Pelanggan</H><div className="list">{res.customers.map(c => <Item key={c.id} icon={Users} color="#1FA3B5" title={c.name} sub={[c.phone, c.group].filter(Boolean).join(' · ') || 'Pelanggan'} onClick={() => nav.push('customer', { id: c.id })} />)}</div></>}
      {res?.sales.length > 0 && archLocked && <><H>Transaksi</H><button className="btn soft block" onClick={async () => { if (await useUI.getState().requirePin('history', 'Buka arsip nota')) setQ(q + ' '); }}>🔒 {res.sales.length} nota ditemukan · buka dengan PIN owner</button></>}
      {res?.sales.length > 0 && !archLocked && <><H>Transaksi</H><div className="list">{res.sales.map(x => <Item key={x.id} icon={Receipt} color="var(--primary)" title={`${x.no}${x.customer ? ' · ' + x.customer : ''}`} sub={`${fmtDateTime(x.date)} · ${rp(x.total)}${x.status === 'void' ? ' · batal' : ''}`} onClick={() => nav.push('sale', { id: x.id })} />)}</div></>}
      {res?.products.length > 0 && <><H>Produk</H><div className="list">{res.products.map(p => <Item key={p.id} icon={Package} color="var(--info)" title={`${p.emoji ? p.emoji + ' ' : ''}${p.name}`} sub={`${rp(p.price)}${p.stock != null ? ' · stok ' + fmtQty(p.stock, p.unit) : ''}`} onClick={() => nav.push('products', { q: p.name })} />)}</div></>}
      {res?.finance.length > 0 && <><H>Catatan keuangan</H><div className="list">{res.finance.map(f => <div key={f.id} className="li"><div className="ic" style={{ background: f.type === 'out' ? 'var(--expense-soft)' : 'var(--income-soft)', color: f.type === 'out' ? 'var(--expense)' : 'var(--income)' }}><Wallet size={20} /></div><div className="grow"><div className="t">{f.note}</div><div className="s">{fmtDateTime(f.date)}</div></div><span className={'bold num ' + (f.type === 'out' ? 'red' : 'green')}>{rp(f.amount)}</span></div>)}</div></>}
    </Page>
  );
}

// ======================================================================
// Rekap harian
// ======================================================================
export function DailyRecap() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  useStore(st => st.sales.length);
  const text = dailyRecap();
  return (
    <Page title="Rekap harian" footer={<button className="btn block lg" style={{ background: '#25D366', color: '#fff' }} disabled={!s.ownerPhone} onClick={() => openWa(s.ownerPhone, text)}><Send size={20} /> Kirim ke WhatsApp</button>}>
      <Field label="No. WhatsApp pemilik / atasan" hint="Rekap dikirim ke nomor ini"><input className="input" inputMode="tel" value={s.ownerPhone} onChange={e => set({ ownerPhone: e.target.value })} placeholder="08xxxxxxxxxx" /></Field>
      <div className="small" style={{ background: '#DCF8C6', color: '#111', borderRadius: 14, padding: '12px 14px', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{text}</div>
      <button className="btn soft block mt12" onClick={async () => { try { await navigator.clipboard.writeText(text); toast('Rekap disalin'); } catch { toast('Tidak bisa menyalin', { type: 'error' }); } }}>Salin teks</button>
    </Page>
  );
}

// ======================================================================
// Cucian lama belum diambil
// ======================================================================
export function useStaleOrders() {
  const sales = useStore(s => s.sales); const days = useStore(s => s.settings.staleDays ?? 3);
  return useMemo(() => sales.filter(x => x.status !== 'void' && x.work === 'ready' && Date.now() - (x.readyAt || x.due || x.date) > days * 864e5).sort((a, b) => (a.readyAt || a.date) - (b.readyAt || b.date)), [sales, days]);
}
export function StaleOrders() {
  const list = useStaleOrders(); const s = useStore(st => st.settings); const customers = useStore(st => st.customers);
  const phoneOf = x => x.phone || customers.find(c => c.id === x.customerId)?.phone || '';
  const remind = x => openWa(phoneOf(x), `Halo ${x.customer || 'Kak'}, ${s.bizType === 'laundry' ? 'cucian' : 'pesanan'} Anda di ${s.storeName} (${x.no}) sudah siap sejak ${fmtDate(x.readyAt || x.date)} dan belum diambil. Silakan diambil ya${x.status === 'debt' ? `, sisa pembayaran ${rp(x.total - paidOf(x))}` : ''}. Terima kasih 🙏`);
  return (
    <Page title={s.bizType === 'laundry' ? 'Cucian belum diambil' : 'Pesanan belum diambil'} sub={`Siap lebih dari ${s.staleDays} hari`}>
      {list.length === 0 ? <Empty title="Tidak ada yang menumpuk 👍" text={`Semua ${s.bizType === 'laundry' ? 'cucian' : 'pesanan'} siap sudah diambil dalam ${s.staleDays} hari.`} /> : (
        <div className="list">{list.map(x => { const d = Math.floor((Date.now() - (x.readyAt || x.date)) / 864e5); return (
          <div key={x.id} className="li">
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push('sale', { id: x.id })}>
              <div className="t ellipsis">{x.customer || 'Tanpa nama'}{x.rack ? <span className="tag blue" style={{ marginLeft: 6 }}>Rak {x.rack}</span> : null}</div>
              <div className="s">{x.no} · {rp(x.total)}{x.status === 'debt' ? ' · belum lunas' : ''}</div>
              <div className="tiny bold red">Sudah {d} hari menunggu</div>
            </button>
            {phoneOf(x) && <button className="btn sm" style={{ background: '#25D366', color: '#fff' }} onClick={() => remind(x)}><MessageCircle size={17} /> Ingatkan</button>}
          </div>); })}</div>
      )}
    </Page>
  );
}

// ======================================================================
// Komponen kecil yang dipakai layar lain
// ======================================================================

// Pusat pengingat di Beranda
export function Reminders() {
  const st = useStore();
  const stale = useStaleOrders();
  const items = [];
  const bdays = st.customers.filter(c => daysToBirthday(c.birthday) === 0);
  if (bdays.length) items.push({ icon: Cake, color: '#D9488F', text: `Ulang tahun hari ini: ${bdays.map(c => c.name).slice(0, 3).join(', ')}`, go: 'birthdays' });
  if (stale.length) items.push({ icon: Archive, color: 'var(--expense)', text: `${stale.length} ${st.settings.bizType === 'laundry' ? 'cucian' : 'pesanan'} siap > ${st.settings.staleDays} hari belum diambil`, go: 'stale' });
  const key = monthKey(); const today = new Date().getDate();
  const bills = st.bills.filter(b => !b.paid?.[key] && (b.day || 1) - today <= 3);
  if (bills.length) items.push({ icon: CalendarClock, color: '#8E5BD8', text: `Tagihan: ${bills.map(b => b.name).slice(0, 2).join(', ')}${bills.some(b => today > (b.day || 1)) ? ' (lewat tempo)' : ' segera jatuh tempo'}`, go: 'bills' });
  const pay = st.payables.filter(p => !p.settledAt && p.due && p.due - Date.now() < 3 * 864e5);
  if (pay.length) items.push({ icon: Truck, color: 'var(--expense)', text: `Utang ke ${pay[0].supplier}${pay.length > 1 ? ` +${pay.length - 1}` : ''} jatuh tempo`, go: 'payables' });
  const pk = st.pickups.filter(p => p.days?.includes(new Date().getDay()) && !p.done?.[new Date().toDateString()]);
  if (pk.length) items.push({ icon: Truck, color: '#2F6FDB', text: `Jemput hari ini: ${pk.map(p => p.name).slice(0, 3).join(', ')}`, go: 'pickups' });
  const cp = st.complaints.filter(c => c.status !== 'done');
  if (cp.length) items.push({ icon: MessageSquareWarning, color: '#D9488F', text: `${cp.length} komplain belum selesai`, go: 'complaints' });
  const todos = st.todos.filter(t => !todoDone(t));
  if (todos.length) items.push({ icon: ListChecks, color: 'var(--primary)', text: `${todos.length} tugas hari ini: ${todos[0].text}`, go: 'todos' });
  if (!items.length) return null;
  return (
    <>
      <div className="section-title">Pengingat</div>
      <div className="list">{items.map((it, i) => (
        <button key={i} className="li" onClick={() => { fx('tap'); nav.push(it.go); }}>
          <div className="ic" style={{ background: `color-mix(in srgb, ${it.color} 14%, var(--surface))`, color: it.color }}><it.icon size={20} /></div>
          <div className="grow small bold" style={{ minWidth: 0, textAlign: 'left' }}>{it.text}</div><ChevronRight size={18} className="chev" />
        </button>))}</div>
    </>
  );
}

// Kalkulator di kasir
export function CalcSheet({ open, onClose }) {
  const [e, setE] = useState('');
  useEffect(() => { if (open) setE(''); }, [open]);
  const v = evalCalc(e);
  const press = k => { fx('tap'); if (k === 'C') setE(''); else if (k === '⌫') setE(x => x.slice(0, -1)); else if (k === '=') { if (v != null) setE(String(v).replace('.', ',')); } else setE(x => (x + k).slice(0, 40)); };
  useEffect(() => {
    if (!open) return;
    const h = ev => { const k = ev.key; if (/^[0-9+\-*/(),.%]$/.test(k)) { ev.preventDefault(); setE(x => x + (k === '*' ? '×' : k === '/' ? '÷' : k)); } else if (k === 'Backspace') setE(x => x.slice(0, -1)); else if (k === 'Enter' || k === '=') { ev.preventDefault(); press('='); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [open, v]);
  const add = () => { if (!v || v <= 0) return; useStore.getState().addManual('Hitungan kalkulator', Math.round(v), 1); fx('add'); toast(`${rp(Math.round(v))} ditambahkan ke pesanan`); onClose(); };
  const keys = ['C', '(', ')', '÷', '7', '8', '9', '×', '4', '5', '6', '-', '1', '2', '3', '+', '0', '000', ',', '='];
  return (
    <Sheet open={open} onClose={onClose} title="Kalkulator" footer={<button className="btn primary block lg" disabled={!v || v <= 0} onClick={add}><Plus size={20} /> Masukkan {v > 0 ? rp(Math.round(v)) : ''} ke pesanan</button>}>
      <div className="card" style={{ textAlign: 'right', padding: '12px 16px' }}>
        <div className="small muted" style={{ minHeight: 20, wordBreak: 'break-all', fontFamily: 'JetBrains Mono, monospace' }}>{e || '0'}</div>
        <div className="num" style={{ fontSize: '2.2rem', fontWeight: 800 }}>{v != null ? v.toLocaleString('id-ID') : '…'}</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, marginTop: 12 }}>
        {keys.map(k => <button key={k} onClick={() => press(k)} className={'btn ' + (k === '=' ? 'primary' : /[÷×\-+()]/.test(k) ? 'soft' : k === 'C' ? 'outline' : '')} style={{ height: 58, fontSize: '1.3rem', fontWeight: 800, background: /^[0-9,]|000/.test(k) ? 'var(--surface)' : undefined, boxShadow: /^[0-9,]|000/.test(k) ? 'var(--shadow)' : undefined }}>{k}</button>)}
        <button onClick={() => press('⌫')} className="btn outline" style={{ gridColumn: 'span 4', height: 46 }}>⌫ Hapus</button>
      </div>
    </Sheet>
  );
}

// Scan barcode / QR pakai kamera
export function ScanSheet({ open, onClose, onCode }) {
  const video = useRef(null); const stop = useRef(null);
  const [err, setErr] = useState(''); const [manual, setManual] = useState('');
  useEffect(() => {
    if (!open) return; setErr(''); setManual('');
    let cancelled = false; let stream = null; let raf = 0; let zx = null;
    const done = code => { if (cancelled) return; cancelled = true; fx('success'); onCode(code); };
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
        const v = video.current; v.srcObject = stream; v.setAttribute('playsinline', ''); await v.play();
        if ('BarcodeDetector' in window) {
          const det = new window.BarcodeDetector();
          const tick = async () => { if (cancelled) return; try { const r = await det.detect(v); if (r[0]?.rawValue) return done(r[0].rawValue); } catch { /* frame not ready */ } raf = requestAnimationFrame(tick); };
          tick();
        } else {
          const { BrowserMultiFormatReader } = await import('@zxing/browser');
          zx = new BrowserMultiFormatReader();
          zx.decodeFromVideoElement(v, (r) => { if (r) done(r.getText()); });
        }
      } catch (e) {
        setErr(e?.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera untuk StrukKu, atau ketik kodenya di bawah.' : 'Kamera tidak bisa dibuka. Ketik kodenya di bawah.');
      }
    })();
    stop.current = () => { cancelled = true; cancelAnimationFrame(raf); try { zx?.reset?.(); } catch { /* */ } stream?.getTracks().forEach(t => t.stop()); };
    return () => stop.current?.();
  }, [open]);
  return (
    <Sheet open={open} onClose={onClose} title="Scan barcode / QR">
      <div style={{ position: 'relative', borderRadius: 18, overflow: 'hidden', background: '#000', aspectRatio: '4/3' }}>
        <video ref={video} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        <div style={{ position: 'absolute', left: '12%', right: '12%', top: '30%', bottom: '30%', border: '3px solid rgba(255,255,255,.85)', borderRadius: 14 }} />
      </div>
      {err ? <div className="small red mt8">{err}</div> : <div className="small muted mt8" style={{ textAlign: 'center' }}>Arahkan kamera ke barcode atau QR produk</div>}
      <div className="row gap8 mt12">
        <input className="input" value={manual} onChange={e => setManual(e.target.value)} onKeyDown={e => e.key === 'Enter' && manual.trim() && onCode(manual.trim())} placeholder="Atau ketik kode barang" />
        <button className="btn primary sm" style={{ height: 54 }} disabled={!manual.trim()} onClick={() => onCode(manual.trim())}>Cari</button>
      </div>
    </Sheet>
  );
}

// Hitung uang laci per pecahan
const DENOMS = [100000, 50000, 20000, 10000, 5000, 2000, 1000, 500, 200, 100];
export function DenomSheet({ open, onClose, onDone }) {
  const [n, setN] = useState({});
  useEffect(() => { if (open) setN({}); }, [open]);
  const total = DENOMS.reduce((a, d) => a + d * (Number(n[d]) || 0), 0);
  return (
    <Sheet open={open} onClose={onClose} title="Hitung per pecahan" footer={<button className="btn primary block lg" onClick={() => { onDone(total); onClose(); }}><Check size={20} /> Pakai {rp(total)}</button>}>
      <div className="list">{DENOMS.map(d => (
        <div key={d} className="li" style={{ padding: '8px 12px' }}>
          <div className="grow bold num">{rp(d)}<span className="tiny muted" style={{ marginLeft: 6 }}>{d >= 1000 ? 'kertas' : 'koin'}</span></div>
          <div className="row" style={{ gap: 0, background: 'var(--bg2)', borderRadius: 12, padding: 3 }}>
            <button onClick={() => setN({ ...n, [d]: Math.max(0, (Number(n[d]) || 0) - 1) })} style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--surface)' }}>−</button>
            <input className="num" inputMode="numeric" value={n[d] || ''} onChange={e => setN({ ...n, [d]: e.target.value.replace(/\D/g, '') })} placeholder="0" style={{ width: 52, textAlign: 'center', border: 0, background: 'transparent', fontWeight: 800, fontSize: '1.05rem', color: 'var(--text)' }} />
            <button onClick={() => setN({ ...n, [d]: (Number(n[d]) || 0) + 1 })} style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--primary)', color: 'var(--on-primary)' }}>+</button>
          </div>
          <div className="num small bold" style={{ width: 92, textAlign: 'right' }}>{rp(d * (Number(n[d]) || 0), false)}</div>
        </div>))}</div>
      <div className="card mt12 row" style={{ justifyContent: 'space-between' }}><span className="bold">Total</span><span className="num bold" style={{ fontSize: '1.4rem' }}>{rp(total)}</span></div>
    </Sheet>
  );
}

// Foto kondisi barang
export function Photo({ id, size = 72, onRemove, onOpen }) {
  const [src, setSrc] = useState(null);
  useEffect(() => { let on = true; getPhoto(id).then(s => on && setSrc(s)); return () => { on = false; }; }, [id]);
  return (
    <div style={{ position: 'relative', width: size, height: size, borderRadius: 14, overflow: 'hidden', background: 'var(--bg2)', flex: 'none' }}>
      {src && <img src={src} alt="" onClick={() => onOpen?.(src)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
      {onRemove && <button onClick={onRemove} style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, background: 'rgba(0,0,0,.6)', color: '#fff', display: 'grid', placeItems: 'center' }}><X size={14} /></button>}
    </div>
  );
}
export function PhotoStrip({ ids = [], onChange, max = 3, readOnly }) {
  const [view, setView] = useState(null);
  const add = async () => {
    const f = await pickFile('image/*'); if (!f) return;
    try { const d = await readDataUrl(f); const small = await resizeImage(d, 640); const id = await savePhoto(small); onChange([...ids, id]); fx('success'); }
    catch { toast('Foto tidak bisa disimpan', { type: 'error' }); }
  };
  return (
    <>
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>
        {ids.map(id => <Photo key={id} id={id} onOpen={setView} onRemove={readOnly ? null : () => { deletePhoto(id); onChange(ids.filter(x => x !== id)); }} />)}
        {!readOnly && ids.length < max && <button onClick={add} style={{ width: 72, height: 72, borderRadius: 14, border: '2px dashed var(--line)', display: 'grid', placeItems: 'center', color: 'var(--muted)' }}><Camera size={24} /></button>}
      </div>
      {view && <div onClick={() => setView(null)} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.88)', zIndex: 400, display: 'grid', placeItems: 'center', padding: 16 }}><img src={view} alt="" style={{ maxWidth: '100%', maxHeight: '100%', borderRadius: 12 }} /></div>}
    </>
  );
}

// Nomor rak
export function RackSheet({ sale, onClose, onSaved }) {
  const [r, setR] = useState('');
  useEffect(() => { if (sale) setR(sale.rack || ''); }, [sale?.id]);
  const save = () => { useStore.getState().setRack(sale.id, r.trim().toUpperCase()); fx('success'); onClose(); onSaved?.(); };
  return (
    <Sheet open={!!sale} onClose={onClose} title="Simpan di rak mana?" footer={<div className="row gap12"><button className="btn outline" onClick={() => { onClose(); onSaved?.(); }}>Lewati</button><button className="btn primary grow lg" onClick={save}>Simpan</button></div>}>
      <Field label="Nomor / nama rak" hint="Supaya cepat ketemu saat pelanggan datang"><input className="input" autoFocus value={r} onChange={e => setR(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} placeholder="Contoh: A3" style={{ fontSize: '1.4rem', fontWeight: 800, textAlign: 'center', textTransform: 'uppercase' }} /></Field>
      <div className="row gap8" style={{ flexWrap: 'wrap' }}>{['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2'].map(x => <button key={x} className={'chip' + (r === x ? ' on' : '')} onClick={() => setR(x)}>{x}</button>)}</div>
    </Sheet>
  );
}

// Label harga produk (nama, harga, QR kode barang)
export async function printPriceLabel(p, n = 1) {
  const s = useStore.getState().settings; const w = charsFor(s.paper);
  const blocks = [];
  const line = (text, o = {}) => blocks.push({ t: 'line', text, align: o.align || 'c', bold: !!o.bold, big: !!o.big, tall: false });
  for (let i = 0; i < n; i++) {
    if (s.storeName) line(s.storeName.slice(0, w));
    line(p.name.slice(0, Math.floor(w)), { bold: true });
    line(rp(p.price) + (p.unit && p.unit !== 'pcs' ? '/' + p.unit : ''), { big: true, bold: true });
    blocks.push({ t: 'qr', data: p.sku || p.name });
    if (p.sku) line(p.sku);
    if (i < n - 1) line('-'.repeat(w));
  }
  return printBlocks(blocks, { name: 'label-harga' });
}
