// v1.5: 20 fitur keren — layar pelanggan, promo otomatis & diskon grup, jadwal jemput, rute antar,
// pelanggan yang lama tidak datang, analisis usaha, daftar harga, komplain, rating, dll.
import { useEffect, useMemo, useState } from 'react';
import {
  Monitor, BadgePercent, CalendarClock, MapPin, UserX, LineChart, ListOrdered, MessageSquareWarning, Plus, Trash2, Check, Send,
  MessageCircle, Navigation, Printer, Copy, ChevronRight, Truck, Home as HomeIcon, Star, Trophy, PackageX, TrendingUp, Scale, Shirt, Clock
} from 'lucide-react';
import { useStore, calcCart, fmtQty, EXPENSE_CATS } from '../store.js';
import { nav, toast, confirmDialog } from '../ui.js';
import { rp, rpShort, fmtDate, fmtDateTime, fmtTime, relDay, startOfDay, BULAN, BLN, HARI } from '../lib/format.js';
import { fx } from '../lib/fx.js';
import { Page, Sheet, Field, MoneyInput, NumInput, Toggle, Seg, Empty } from '../components/ui.jsx';
import { BarChart } from '../components/charts.jsx';
import { printBlocks } from '../lib/printer.js';
import { charsFor } from '../lib/receipt.js';
import { priceListText } from '../lib/extras2.js';
import { openWa } from './Customers.jsx';
import { CustomerPicker } from '../components/CustomerPicker.jsx';

const paidOf = s => (s.payments || []).reduce((a, p) => a + p.amount, 0);
const H = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const Row = ({ title, sub, children }) => (
  <div className="row" style={{ padding: '10px 0' }}><div className="grow"><div className="bold">{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>{children}</div>
);
const mapsUrl = q => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

// ======================================================================
// 1. Layar pelanggan (tampilan untuk pembeli)
// ======================================================================
export function CustomerDisplay() {
  const cart = useStore(s => s.cart); const s = useStore(st => st.settings); const qris = useStore(st => st.qris); const logo = useStore(st => st.logo);
  const c = calcCart(cart, s);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000 * 20); return () => clearInterval(t); }, []);
  return (
    <div className="page" style={{ background: 'linear-gradient(160deg, var(--primary-2), var(--primary-dark))', color: '#fff' }}>
      <div className="row" style={{ padding: 'calc(var(--safe-top) + 14px) 18px 6px', gap: 12 }}>
        {logo && <img src={logo} alt="" style={{ width: 46, height: 46, borderRadius: 12, background: '#fff', objectFit: 'contain' }} />}
        <div className="grow"><div className="bold" style={{ fontSize: '1.3rem' }}>{s.storeName}</div><div className="small" style={{ opacity: 0.85 }}>{HARI[new Date(now).getDay()]}, {fmtDate(now)} · {fmtTime(now)}</div></div>
        <button className="btn sm" style={{ background: 'rgba(255,255,255,.18)', color: '#fff' }} onClick={() => nav.pop()}>Tutup</button>
      </div>
      <div className="scroll" style={{ padding: '10px 18px calc(var(--safe-bottom) + 20px)' }}>
        {c.lines.length === 0 ? (
          <div className="col" style={{ alignItems: 'center', justifyContent: 'center', textAlign: 'center', minHeight: '60vh', gap: 10 }}>
            <div style={{ fontSize: 64 }}>👋</div>
            <div className="bold" style={{ fontSize: '2rem' }}>Selamat datang</div>
            <div style={{ fontSize: '1.1rem', opacity: 0.9 }}>di {s.storeName}</div>
          </div>
        ) : <>
          {cart.customer && <div className="bold" style={{ fontSize: '1.1rem', marginBottom: 8 }}>Halo, {cart.customer} 👋</div>}
          <div style={{ background: 'rgba(255,255,255,.12)', borderRadius: 20, padding: '8px 16px' }}>
            {c.lines.map(l => (
              <div key={l.key} className="row" style={{ padding: '10px 0', borderBottom: '1px solid rgba(255,255,255,.15)', gap: 10 }}>
                <span style={{ fontSize: 24 }}>{l.emoji || '•'}</span>
                <div className="grow" style={{ minWidth: 0 }}><div className="bold" style={{ fontSize: '1.1rem' }}>{l.name}</div><div className="small" style={{ opacity: 0.85 }}>{fmtQty(l.qty, l.unit)} × {rp(l.price)}</div></div>
                <div className="bold num" style={{ fontSize: '1.15rem' }}>{rp(l.total)}</div>
              </div>))}
            {[[c.discount + c.vDisc + c.pDisc + c.promoDisc, 'Hemat', true], [c.express, 'Layanan kilat'], [c.tax, 'Pajak'], [c.service, 'Layanan'], [c.extra, s.extraLabel || 'Biaya tambahan']].filter(([v]) => v > 0).map(([v, l, neg]) => (
              <div key={l} className="row" style={{ justifyContent: 'space-between', padding: '8px 0', opacity: 0.95 }}><span>{l}</span><span className="num bold">{neg ? '-' : ''}{rp(v)}</span></div>))}
          </div>
          <div style={{ textAlign: 'center', marginTop: 22 }}>
            <div className="bold" style={{ opacity: 0.85 }}>TOTAL</div>
            <div className="num" style={{ fontSize: 'clamp(2.6rem, 12vw, 5rem)', fontWeight: 800, letterSpacing: '-.02em' }}>{rp(c.total)}</div>
            {c.promo && <div className="bold" style={{ background: 'var(--accent)', color: '#3A2600', display: 'inline-block', borderRadius: 12, padding: '4px 12px' }}>🎉 Promo {c.promo.name}</div>}
          </div>
          {qris && <div style={{ background: '#fff', borderRadius: 20, padding: 14, marginTop: 18, textAlign: 'center' }}><div className="bold" style={{ color: '#111' }}>Bayar pakai QRIS</div><img src={qris} alt="QRIS" style={{ width: '100%', maxWidth: 300 }} /></div>}
        </>}
      </div>
    </div>
  );
}

// ======================================================================
// 2. Promo otomatis + 3. diskon per grup
// ======================================================================
export function Promos() {
  const promos = useStore(s => s.promos); const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const groups = s.custGroups || [];
  const [edit, setEdit] = useState(null);
  const when = p => `${p.days?.length && p.days.length < 7 ? p.days.map(d => H[d]).join(', ') : 'Setiap hari'}${p.from != null && !(Number(p.from) === 0 && Number(p.to) === 24) ? ` · jam ${p.from}–${p.to}` : ''}`;
  return (
    <Page title="Promo otomatis" sub="Diskon jalan sendiri di hari / jam tertentu" right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      {promos.length === 0 ? <div className="card muted small" style={{ textAlign: 'center' }}>Belum ada promo. Contoh: <b>Selasa Hemat</b> diskon 10% setiap Selasa, atau <b>Happy hour</b> jam 13–15.</div> : (
        <div className="list">{promos.map(p => (
          <button key={p.id} className="li" onClick={() => setEdit(p)} style={{ opacity: p.active === false ? 0.55 : 1 }}>
            <div className="ic" style={{ background: 'var(--accent-soft)', color: '#C27C00' }}><BadgePercent size={21} /></div>
            <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{p.name}</div><div className="s">{p.type === 'pct' ? `${p.value}%` : rp(p.value)} · {when(p)}{p.min ? ` · min ${rp(p.min)}` : ''}</div></div>
            <span className={'tag ' + (p.active === false ? 'gray' : 'green')}>{p.active === false ? 'Mati' : 'Aktif'}</span>
          </button>))}</div>
      )}
      <div className="section-title">Diskon otomatis per grup pelanggan</div>
      <div className="card">
        {groups.length === 0 ? <div className="small muted">Belum ada grup. Atur grup di data pelanggan.</div> : groups.map(g => (
          <div key={g} className="row" style={{ padding: '6px 0', gap: 12 }}>
            <span className="grow bold">{g}</span>
            <div style={{ width: 110 }}><input className="input num" inputMode="numeric" style={{ height: 46, textAlign: 'center' }} value={s.groupDisc?.[g] || ''} placeholder="0" onChange={e => set({ groupDisc: { ...(s.groupDisc || {}), [g]: Math.min(100, Number(e.target.value.replace(/\D/g, '')) || 0) } })} /></div>
            <span className="muted bold">%</span>
          </div>))}
        <div className="tiny muted mt8">Dipakai otomatis saat pelanggan grup itu dipilih di kasir (kalau pelanggan tidak punya diskon pribadi).</div>
      </div>
      <PromoSheet p={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
function PromoSheet({ p, onClose }) {
  const [f, setF] = useState(null);
  useEffect(() => { if (p) setF({ name: '', type: 'pct', value: 10, days: [], from: 0, to: 24, min: 0, active: true, ...p }); }, [p]);
  const tog = d => setF({ ...f, days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d].sort() });
  return (
    <Sheet open={!!p} onClose={onClose} title={p?.id ? 'Ubah promo' : 'Promo baru'}
      footer={<div className="row gap12">{p?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={() => { useStore.getState().deletePromo(p.id); onClose(); }}><Trash2 size={20} /></button>}
        <button className="btn primary grow lg" disabled={!f?.name?.trim() || !f?.value} onClick={() => { useStore.getState().savePromo({ ...f, name: f.name.trim(), value: f.type === 'pct' ? Math.min(100, Number(f.value) || 0) : Number(f.value) || 0, from: Math.min(23, Number(f.from) || 0), to: Math.min(24, Math.max(1, Number(f.to) || 24)) }); fx('success'); onClose(); }}>Simpan</button></div>}>
      {f && <>
        <Field label="Nama promo" hint="Tercetak di nota"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="Contoh: Selasa Hemat" /></Field>
        <Field label="Jenis"><Seg value={f.type} onChange={t => setF({ ...f, type: t, value: t === 'pct' ? 10 : 2000 })} options={[{ value: 'pct', label: 'Persen' }, { value: 'rp', label: 'Rupiah' }]} /></Field>
        <Field label={f.type === 'pct' ? 'Diskon (%)' : 'Potongan (Rp)'}>{f.type === 'pct' ? <NumInput value={f.value} onChange={v => setF({ ...f, value: v })} /> : <MoneyInput value={f.value} onChange={v => setF({ ...f, value: v })} />}</Field>
        <Field label="Hari berlaku" hint="Tidak dipilih = setiap hari"><div className="row gap8" style={{ flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} className={'chip' + (f.days.includes(d) ? ' on' : '')} onClick={() => tog(d)}>{H[d]}</button>)}</div></Field>
        <div className="row gap12">
          <div className="grow"><Field label="Mulai jam"><NumInput value={f.from} onChange={v => setF({ ...f, from: v })} /></Field></div>
          <div className="grow"><Field label="Sampai jam"><NumInput value={f.to} onChange={v => setF({ ...f, to: v })} /></Field></div>
        </div>
        <Field label="Minimal belanja (opsional)"><MoneyInput value={f.min} onChange={v => setF({ ...f, min: v })} /></Field>
        <Row title="Promo aktif"><Toggle on={f.active !== false} onChange={v => setF({ ...f, active: v })} /></Row>
      </>}
    </Sheet>
  );
}

// ======================================================================
// 4. Jadwal jemput rutin
// ======================================================================
export function Pickups() {
  const pickups = useStore(s => s.pickups); const s = useStore(st => st.settings);
  const [edit, setEdit] = useState(null);
  const today = new Date().getDay(); const key = new Date().toDateString();
  const todays = pickups.filter(p => p.days?.includes(today));
  const others = pickups.filter(p => !p.days?.includes(today));
  const Card = ({ p }) => {
    const done = p.done?.[key];
    return (
      <div className="li">
        <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => setEdit(p)}>
          <div className="t ellipsis">{p.name}{p.time ? <span className="tag blue" style={{ marginLeft: 6 }}>{p.time}</span> : null}</div>
          <div className="s ellipsis">{(p.days || []).map(d => H[d]).join(', ')}{p.address ? ` · ${p.address}` : ''}</div>
          {p.note && <div className="tiny muted">📝 {p.note}</div>}
        </button>
        {p.days?.includes(today) && (done ? <span className="tag green"><Check size={13} /> Dijemput</span> : <div className="row gap8">
          {p.address && <a className="icon-btn solid" href={mapsUrl(p.address)} target="_blank" rel="noreferrer"><Navigation size={18} /></a>}
          {p.phone && <button className="icon-btn" style={{ background: '#25D366', color: '#fff' }} onClick={() => openWa(p.phone, `Halo ${p.name}, kurir ${s.storeName} sedang menuju untuk jemput ${s.bizType === 'laundry' ? 'cucian' : 'pesanan'} ya 🙏`)}><MessageCircle size={18} /></button>}
          <button className="btn sm primary" onClick={() => { useStore.getState().markPickup(p.id); fx('success'); }}>Selesai</button>
        </div>)}
      </div>);
  };
  return (
    <Page title="Jadwal jemput rutin" sub={`${todays.length} jadwal hari ini`} right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      {pickups.length === 0 ? <Empty title="Belum ada jadwal" text="Untuk pelanggan langganan yang cucian / pesanannya dijemput rutin, misal setiap Senin & Kamis jam 9." action={<button className="btn primary" onClick={() => setEdit({})}><Plus size={20} /> Tambah jadwal</button>} /> : <>
        <div className="section-title" style={{ marginTop: 0 }}>Hari ini · {HARI[today]}</div>
        {todays.length ? <div className="list">{todays.sort((a, b) => (a.time || '').localeCompare(b.time || '')).map(p => <Card key={p.id} p={p} />)}</div> : <div className="card muted small">Tidak ada jadwal jemput hari ini</div>}
        {others.length > 0 && <><div className="section-title">Hari lain</div><div className="list">{others.map(p => <Card key={p.id} p={p} />)}</div></>}
      </>}
      <PickupSheet p={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
function PickupSheet({ p, onClose }) {
  const [f, setF] = useState(null); const [pick, setPick] = useState(false);
  useEffect(() => { if (p) setF({ name: '', phone: '', address: '', days: [], time: '09:00', note: '', ...p }); }, [p]);
  return (
    <Sheet open={!!p} onClose={onClose} title={p?.id ? 'Ubah jadwal' : 'Jadwal jemput baru'}
      footer={<div className="row gap12">{p?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={() => { useStore.getState().deletePickup(p.id); onClose(); }}><Trash2 size={20} /></button>}
        <button className="btn primary grow lg" disabled={!f?.name?.trim() || !f?.days?.length} onClick={() => { useStore.getState().savePickup({ ...f, name: f.name.trim() }); fx('success'); onClose(); }}>Simpan</button></div>}>
      {f && <>
        <button className="btn soft block sm" style={{ marginBottom: 12 }} onClick={() => setPick(true)}>Ambil dari data pelanggan</button>
        <Field label="Nama pelanggan"><input className="input" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="No. WA"><input className="input" inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
        <Field label="Alamat jemput"><input className="input" value={f.address} onChange={e => setF({ ...f, address: e.target.value })} /></Field>
        <Field label="Hari jemput"><div className="row gap8" style={{ flexWrap: 'wrap' }}>{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} className={'chip' + (f.days.includes(d) ? ' on' : '')} onClick={() => setF({ ...f, days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d] })}>{H[d]}</button>)}</div></Field>
        <Field label="Jam"><input type="time" className="input" value={f.time} onChange={e => setF({ ...f, time: e.target.value })} /></Field>
        <Field label="Catatan"><input className="input" value={f.note} onChange={e => setF({ ...f, note: e.target.value })} placeholder="Contoh: rumah pagar hijau" /></Field>
        <CustomerPicker open={pick} onClose={() => setPick(false)} onPick={c => c && setF({ ...f, name: c.name, phone: c.phone || '', address: c.address || '', customerId: c.id })} />
      </>}
    </Sheet>
  );
}

// ======================================================================
// 5. Rute antar
// ======================================================================
export function DeliveryRoute() {
  const sales = useStore(s => s.sales); const customers = useStore(s => s.customers); const s = useStore(st => st.settings);
  const list = sales.filter(x => x.delivery && x.status !== 'void' && x.work && x.work !== 'done').sort((a, b) => (a.work === 'ready' ? 0 : 1) - (b.work === 'ready' ? 0 : 1) || (a.due || 0) - (b.due || 0));
  const info = x => { const c = customers.find(y => y.id === x.customerId); return { phone: x.phone || c?.phone || '', address: x.address || c?.address || '' }; };
  const ready = list.filter(x => x.work === 'ready' && info(x).address);
  const allRoute = ready.length > 1 ? `https://www.google.com/maps/dir/${ready.map(x => encodeURIComponent(info(x).address)).join('/')}` : null;
  return (
    <Page title="Rute antar" sub={`${list.filter(x => x.work === 'ready').length} siap diantar · ${list.filter(x => x.work === 'process').length} masih diproses`}>
      {allRoute && <a className="btn primary block" href={allRoute} target="_blank" rel="noreferrer" style={{ marginBottom: 12 }}><Navigation size={20} /> Buka rute semua di Google Maps</a>}
      {list.length === 0 ? <Empty title="Tidak ada yang perlu diantar" text="Nyalakan “Antar ke rumah” di kasir untuk pesanan yang diantar." /> : (
        <div className="list">{list.map((x, i) => { const { phone, address } = info(x); return (
          <div key={x.id} className="li" style={{ alignItems: 'flex-start' }}>
            <div className="ic" style={{ background: x.work === 'ready' ? 'var(--income-soft)' : 'var(--bg2)', color: x.work === 'ready' ? 'var(--income)' : 'var(--muted)', fontWeight: 800 }}>{i + 1}</div>
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push('sale', { id: x.id })}>
              <div className="t ellipsis">{x.customer || 'Tanpa nama'}</div>
              <div className="s">{address || <span className="red">Alamat belum diisi</span>}</div>
              <div className="tiny muted">{x.no} · {x.work === 'ready' ? 'Siap diantar' : 'Masih diproses'}{x.status === 'debt' ? ` · tagih ${rp(x.total - paidOf(x))}` : ' · lunas'}</div>
            </button>
            <div className="col gap8">
              {address && <a className="icon-btn solid" href={mapsUrl(address)} target="_blank" rel="noreferrer"><MapPin size={18} /></a>}
              {phone && <button className="icon-btn" style={{ background: '#25D366', color: '#fff' }} onClick={() => openWa(phone, `Halo ${x.customer || 'Kak'}, ${s.bizType === 'laundry' ? 'cucian' : 'pesanan'} Anda (${x.no}) sedang diantar ke alamat ya 🛵${x.status === 'debt' ? ` Mohon siapkan ${rp(x.total - paidOf(x))}.` : ''}`)}><MessageCircle size={18} /></button>}
            </div>
          </div>); })}</div>
      )}
    </Page>
  );
}

// ======================================================================
// 6. Pelanggan yang lama tidak datang
// ======================================================================
export function LostCustomers() {
  const customers = useStore(s => s.customers); const sales = useStore(s => s.sales); const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const days = s.lostDays || 30;
  const list = useMemo(() => {
    const last = new Map();
    sales.forEach(x => { if (x.status !== 'void' && x.customerId) { const v = last.get(x.customerId) || { last: 0, count: 0, spent: 0 }; v.last = Math.max(v.last, x.date); v.count++; v.spent += x.total; last.set(x.customerId, v); } });
    return customers.map(c => ({ c, ...(last.get(c.id) || { last: 0, count: 0, spent: 0 }) })).filter(x => x.count > 0 && Date.now() - x.last > days * 864e5).sort((a, b) => b.spent - a.spent);
  }, [customers, sales, days]);
  const msg = c => `Halo ${c.name}, sudah lama tidak mampir ke ${s.storeName} nih 😊 Kami kangen! Ada yang bisa kami bantu? Ditunggu kedatangannya ya 🙏`;
  return (
    <Page title="Pelanggan lama tidak datang" sub={`${list.length} pelanggan`}>
      <Seg value={days} onChange={v => set({ lostDays: v })} options={[{ value: 14, label: '14 hari' }, { value: 30, label: '30 hari' }, { value: 60, label: '60 hari' }, { value: 90, label: '90 hari' }]} />
      <div className="mt12">{list.length === 0 ? <Empty title="Semua pelanggan masih aktif 👍" /> : (
        <div className="list">{list.map(({ c, last, count, spent }) => (
          <div key={c.id} className="li">
            <button className="grow" style={{ textAlign: 'left', minWidth: 0 }} onClick={() => nav.push('customer', { id: c.id })}>
              <div className="t ellipsis">{c.name}</div>
              <div className="s">Terakhir {fmtDate(last)} · {Math.floor((Date.now() - last) / 864e5)} hari lalu</div>
              <div className="tiny muted">{count}× belanja · total {rp(spent)}</div>
            </button>
            {c.phone && <button className="btn sm" style={{ background: '#25D366', color: '#fff' }} onClick={() => openWa(c.phone, msg(c))}><Send size={16} /> Sapa</button>}
          </div>))}</div>
      )}</div>
    </Page>
  );
}

// ======================================================================
// 7–12. Analisis usaha: perkiraan omzet, grafik 12 bulan, produk paling untung,
// produk tidak laku, kepuasan pelanggan, statistik cucian hari ini
// ======================================================================
export function laundryToday(sales) {
  const from = startOfDay();
  const today = sales.filter(x => x.date >= from && x.status !== 'void');
  const kg = today.reduce((a, x) => a + x.items.filter(i => i.unit === 'kg').reduce((b, i) => b + i.qty, 0), 0);
  const pcs = today.reduce((a, x) => a + (x.pcs || x.items.filter(i => !i.unit || i.unit === 'pcs').reduce((b, i) => b + i.qty, 0)), 0);
  return { nota: today.length, kg: Math.round(kg * 10) / 10, pcs };
}
export function Insights() {
  const st = useStore(); const s = st.settings;
  const now = new Date(); const mFrom = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(); const dayNo = now.getDate();
  const valid = st.sales.filter(x => x.status !== 'void');
  const mtd = valid.filter(x => x.date >= mFrom).reduce((a, x) => a + x.total, 0);
  const forecast = Math.round(mtd / dayNo * dim);
  const lastFrom = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
  const lastM = valid.filter(x => x.date >= lastFrom && x.date < mFrom).reduce((a, x) => a + x.total, 0);
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1); const e = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const ss = valid.filter(x => x.date >= d.getTime() && x.date < e.getTime());
    const out = st.finance.filter(f => f.type === 'out' && f.date >= d.getTime() && f.date < e.getTime()).reduce((a, f) => a + f.amount, 0);
    return { label: BLN[d.getMonth()], from: d.getTime(), omzet: ss.reduce((a, x) => a + x.total, 0), out, count: ss.length };
  }), [st.sales, st.finance]);
  const prod = useMemo(() => {
    const m = {}; const from = Date.now() - 30 * 864e5;
    valid.filter(x => x.date >= from).forEach(x => x.items.forEach(i => { if (!i.pid) return; const v = m[i.pid] || { qty: 0, profit: 0, omzet: 0 }; v.qty += i.qty; v.omzet += i.total ?? i.price * i.qty; v.profit += (i.total ?? i.price * i.qty) - (i.cost || 0) * i.qty; m[i.pid] = v; }));
    return m;
  }, [st.sales]);
  const profitable = st.products.filter(p => prod[p.id]).map(p => ({ p, ...prod[p.id] })).sort((a, b) => b.profit - a.profit).slice(0, 8);
  const dead = st.products.filter(p => !p.hidden && !prod[p.id] && Date.now() - (p.created || 0) > 14 * 864e5);
  const rated = valid.filter(x => x.rating);
  const avg = rated.length ? rated.reduce((a, x) => a + x.rating, 0) / rated.length : 0;
  const dist = [4, 3, 2, 1].map(r => rated.filter(x => x.rating === r).length);
  const lt = laundryToday(st.sales);
  const [pick, setPick] = useState(null);
  return (
    <Page title="Analisis usaha">
      <div className="card" style={{ background: 'linear-gradient(150deg, var(--primary-2), var(--primary-dark))', color: '#fff' }}>
        <div className="row small bold" style={{ opacity: 0.9 }}><TrendingUp size={18} /> Perkiraan omzet {BULAN[now.getMonth()]}</div>
        <div className="num" style={{ fontSize: '2rem', fontWeight: 800 }}>{rp(forecast)}</div>
        <div className="small" style={{ opacity: 0.9 }}>Sudah {rp(mtd)} dalam {dayNo} hari · rata-rata {rp(Math.round(mtd / dayNo))}/hari</div>
        {lastM > 0 && <div className="tiny mt8" style={{ background: 'rgba(255,255,255,.16)', borderRadius: 10, padding: '6px 10px' }}>Bulan lalu {rp(lastM)} → perkiraan {forecast >= lastM ? '▲' : '▼'} {Math.abs(Math.round((forecast - lastM) / lastM * 100))}%</div>}
      </div>
      {s.bizType === 'laundry' && <>
        <div className="section-title">Cucian masuk hari ini</div>
        <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', textAlign: 'center' }}>
          <div><Scale size={20} color="var(--info)" /><div className="bold" style={{ fontSize: '1.3rem' }}>{String(lt.kg).replace('.', ',')}</div><div className="tiny muted">kg</div></div>
          <div><Shirt size={20} color="#8E5BD8" /><div className="bold" style={{ fontSize: '1.3rem' }}>{lt.pcs}</div><div className="tiny muted">potong</div></div>
          <div><ListOrdered size={20} color="var(--primary)" /><div className="bold" style={{ fontSize: '1.3rem' }}>{lt.nota}</div><div className="tiny muted">nota</div></div>
        </div>
      </>}
      <div className="section-title">Omzet 12 bulan</div>
      <div className="card">
        <BarChart data={months.map(m => ({ from: m.from, omzet: m.omzet, out: m.out, label: m.label }))} height={160} />
        <div className="row gap8 mt8" style={{ overflowX: 'auto' }}>{months.map((m, i) => <button key={i} className={'chip' + (pick === i ? ' on' : '')} style={{ height: 32, fontSize: '.75rem' }} onClick={() => setPick(i)}>{m.label}</button>)}</div>
        {pick != null && <div className="small mt8"><b>{BULAN[new Date(months[pick].from).getMonth()]} {new Date(months[pick].from).getFullYear()}</b>: omzet {rp(months[pick].omzet)} · {months[pick].count} transaksi · pengeluaran {rp(months[pick].out)}</div>}
      </div>
      <div className="section-title">Paling untung (30 hari)</div>
      {profitable.length ? <div className="list">{profitable.map(({ p, qty, profit, omzet }, i) => (
        <div key={p.id} className="li"><div className="ic" style={{ background: i < 3 ? 'var(--accent-soft)' : 'var(--bg2)', color: i < 3 ? '#C27C00' : 'var(--muted)' }}>{i === 0 ? <Trophy size={19} /> : <b>{i + 1}</b>}</div>
          <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{p.emoji ? p.emoji + ' ' : ''}{p.name}</div><div className="s">{fmtQty(qty, p.unit)} terjual · omzet {rp(omzet)}</div></div>
          <div className="col" style={{ alignItems: 'flex-end' }}><span className="bold num green">{rp(profit)}</span><span className="tiny muted">{omzet ? Math.round(profit / omzet * 100) : 0}% margin</span></div></div>))}</div>
        : <div className="card muted small">Belum ada penjualan 30 hari terakhir</div>}
      {!p_isEmpty(profitable) && profitable.some(x => !x.p.cost) && <div className="tiny muted mt8">Produk tanpa harga modal dianggap untung 100%. Isi harga modal di data produk supaya akurat.</div>}
      <div className="section-title">Tidak laku 30 hari</div>
      {dead.length ? <div className="list">{dead.slice(0, 15).map(p => (
        <button key={p.id} className="li" onClick={() => nav.push('products', { q: p.name })}><div className="ic" style={{ background: 'var(--expense-soft)', color: 'var(--expense)' }}><PackageX size={19} /></div>
          <div className="grow" style={{ minWidth: 0, textAlign: 'left' }}><div className="t ellipsis">{p.name}</div><div className="s">{rp(p.price)}{p.stock != null ? ` · stok ${fmtQty(p.stock, p.unit)}` : ''}</div></div><ChevronRight size={18} className="chev" /></button>))}</div>
        : <div className="card muted small">Semua produk terjual dalam 30 hari 👍</div>}
      <div className="section-title">Kepuasan pelanggan</div>
      <div className="card">
        {rated.length ? <>
          <div className="row" style={{ gap: 14 }}><div style={{ fontSize: 40 }}>{RATES[Math.round(avg) - 1]?.e || '🙂'}</div><div><div className="bold" style={{ fontSize: '1.4rem' }}>{avg.toFixed(1).replace('.', ',')} / 4</div><div className="tiny muted">dari {rated.length} penilaian</div></div></div>
          {dist.map((n, i) => <div key={i} className="row small mt8" style={{ gap: 8 }}><span style={{ width: 26 }}>{RATES[3 - i].e}</span><div className="grow" style={{ height: 8, borderRadius: 4, background: 'var(--bg2)', overflow: 'hidden' }}><div style={{ width: `${rated.length ? n / rated.length * 100 : 0}%`, height: '100%', background: 'var(--primary)' }} /></div><span className="num" style={{ width: 24, textAlign: 'right' }}>{n}</span></div>)}
        </> : <div className="small muted">Belum ada penilaian. Tanyakan pelanggan saat pesanan diambil, lalu ketuk emoji di halaman transaksi.</div>}
      </div>
    </Page>
  );
}
const p_isEmpty = a => !a || !a.length;

// 13. Rating kepuasan (dipakai di detail transaksi)
export const RATES = [{ v: 1, e: '😞', l: 'Kecewa' }, { v: 2, e: '😐', l: 'Biasa' }, { v: 3, e: '😊', l: 'Puas' }, { v: 4, e: '😍', l: 'Sangat puas' }];
export function RatingRow({ sale }) {
  return (
    <div className="card mt12">
      <div className="bold small">Penilaian pelanggan</div>
      <div className="row mt8" style={{ justifyContent: 'space-around' }}>
        {RATES.map(r => (
          <button key={r.v} onClick={() => { fx('tap'); useStore.getState().rateSale(sale.id, sale.rating === r.v ? 0 : r.v); if (r.v <= 1 && sale.rating !== r.v) toast('Catat keluhannya di Komplain supaya ditindaklanjuti', { action: { label: 'CATAT', fn: () => nav.push('complaints', { saleId: sale.id }) } }); }}
            className="col" style={{ alignItems: 'center', gap: 2, opacity: sale.rating && sale.rating !== r.v ? 0.35 : 1, transform: sale.rating === r.v ? 'scale(1.15)' : 'none', transition: 'all .15s' }}>
            <span style={{ fontSize: 32 }}>{r.e}</span><span className="tiny bold muted">{r.l}</span>
          </button>))}
      </div>
    </div>
  );
}

// ======================================================================
// 14. Daftar harga (kirim WA / cetak)
// ======================================================================
export function PriceList() {
  const st = useStore(); const text = priceListText(st);
  const print = async () => {
    const w = charsFor(st.settings.paper); const blocks = [];
    text.split('\n').forEach(l => {
      const bold = /^\*.*\*$/.test(l); const t = l.replace(/\*/g, '');
      const m = t.match(/^- (.+): (Rp[\d.]+.*)$/);
      if (m) { const left = m[1], right = m[2]; if (left.length + right.length + 1 <= w) blocks.push({ t: 'line', text: left + ' '.repeat(w - left.length - right.length) + right, align: 'l' }); else { blocks.push({ t: 'line', text: left.slice(0, w), align: 'l' }); blocks.push({ t: 'line', text: right.padStart(w), align: 'l' }); } }
      else blocks.push({ t: 'line', text: t.slice(0, w), align: bold || !t ? 'c' : 'l', bold });
    });
    try { if (await printBlocks(blocks, { name: 'daftar-harga' }) !== 'web') { fx('print'); toast('Daftar harga dicetak'); } } catch (e) { toast(e.message, { type: 'error' }); }
  };
  return (
    <Page title="Daftar harga" footer={<div className="row gap8">
      <button className="btn outline" onClick={print}><Printer size={20} /></button>
      <button className="btn outline" onClick={async () => { try { await navigator.clipboard.writeText(text); toast('Disalin'); } catch { toast('Tidak bisa menyalin', { type: 'error' }); } }}><Copy size={20} /></button>
      <button className="btn grow" style={{ background: '#25D366', color: '#fff' }} onClick={() => { window.location.href = `https://wa.me/?text=${encodeURIComponent(text)}`; }}><Send size={20} /> Kirim WhatsApp</button>
    </div>}>
      <div className="small muted" style={{ marginBottom: 10 }}>Dibuat otomatis dari produk yang tidak disembunyikan. Cocok untuk status WA atau dikirim ke pelanggan baru.</div>
      <div className="small" style={{ background: '#DCF8C6', color: '#111', borderRadius: 14, padding: '12px 14px', whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{text}</div>
    </Page>
  );
}

// ======================================================================
// 15. Komplain
// ======================================================================
export function Complaints({ saleId }) {
  const complaints = useStore(s => s.complaints);
  const [edit, setEdit] = useState(() => (saleId ? { saleId } : null)); const [tab, setTab] = useState('open');
  const list = complaints.filter(c => (tab === 'open' ? c.status !== 'done' : c.status === 'done'));
  return (
    <Page title="Komplain pelanggan" sub={`${complaints.filter(c => c.status !== 'done').length} belum selesai`} right={<button className="icon-btn solid" onClick={() => setEdit({})}><Plus size={22} /></button>}>
      <Seg value={tab} onChange={setTab} options={[{ value: 'open', label: 'Belum selesai' }, { value: 'done', label: 'Selesai' }]} />
      <div className="mt12">{list.length === 0 ? <Empty title={tab === 'open' ? 'Tidak ada komplain 👍' : 'Belum ada yang selesai'} text="Catat keluhan seperti baju luntur, hilang, atau telat supaya bisa ditindaklanjuti." /> : (
        <div className="list">{list.map(c => (
          <button key={c.id} className="li" onClick={() => setEdit(c)} style={{ alignItems: 'flex-start' }}>
            <div className="ic" style={{ background: c.status === 'done' ? 'var(--income-soft)' : 'var(--expense-soft)', color: c.status === 'done' ? 'var(--income)' : 'var(--expense)' }}><MessageSquareWarning size={20} /></div>
            <div className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
              <div className="t">{c.customer || 'Pelanggan'}{c.saleNo ? <span className="tiny muted"> · {c.saleNo}</span> : null}</div>
              <div className="small" style={{ lineHeight: 1.4 }}>{c.text}</div>
              {c.solution && <div className="tiny green bold mt8">✓ {c.solution}</div>}
              <div className="tiny muted">{relDay(c.date)} {fmtTime(c.date)}</div>
            </div>
          </button>))}</div>
      )}</div>
      <ComplaintSheet c={edit} onClose={() => setEdit(null)} />
    </Page>
  );
}
function ComplaintSheet({ c, onClose }) {
  const sales = useStore(s => s.sales);
  const [f, setF] = useState(null);
  useEffect(() => {
    if (!c) return;
    const sale = c.saleId ? sales.find(x => x.id === c.saleId) : null;
    setF({ text: '', solution: '', customer: sale?.customer || '', saleNo: sale?.no || '', status: 'open', ...c });
  }, [c]);
  const save = done => { const sale = sales.find(x => x.no.toLowerCase() === (f.saleNo || '').trim().toLowerCase()); useStore.getState().saveComplaint({ ...f, saleId: sale?.id || f.saleId || null, customer: f.customer || sale?.customer || '', status: done ? 'done' : f.status, doneAt: done ? Date.now() : f.doneAt }); fx('success'); onClose(); };
  return (
    <Sheet open={!!c} onClose={onClose} title={c?.id ? 'Komplain' : 'Catat komplain'}
      footer={<div className="row gap12">{c?.id && <button className="btn outline" style={{ color: 'var(--expense)', width: 60, padding: 0 }} onClick={() => { useStore.getState().deleteComplaint(c.id); onClose(); }}><Trash2 size={20} /></button>}
        <button className="btn outline grow" disabled={!f?.text?.trim()} onClick={() => save(false)}>Simpan</button>
        {f?.status !== 'done' && <button className="btn primary grow" disabled={!f?.text?.trim() || !f?.solution?.trim()} onClick={() => save(true)}><Check size={18} /> Selesai</button>}</div>}>
      {f && <>
        <div className="row gap12">
          <div className="grow"><Field label="Pelanggan"><input className="input" value={f.customer} onChange={e => setF({ ...f, customer: e.target.value })} /></Field></div>
          <div className="grow"><Field label="No. nota (opsional)"><input className="input" value={f.saleNo} onChange={e => setF({ ...f, saleNo: e.target.value.toUpperCase() })} /></Field></div>
        </div>
        <Field label="Keluhan"><textarea className="input" value={f.text} onChange={e => setF({ ...f, text: e.target.value })} placeholder="Contoh: kemeja putih kena luntur" /></Field>
        <Field label="Penyelesaian" hint="Isi untuk menandai selesai"><textarea className="input" value={f.solution} onChange={e => setF({ ...f, solution: e.target.value })} placeholder="Contoh: dicuci ulang gratis, diskon 20% nota berikutnya" /></Field>
      </>}
    </Sheet>
  );
}

// hitung mundur estimasi selesai: "3 jam lagi", "lewat 2 jam"
export function countdown(ts) {
  const d = ts - Date.now(); const a = Math.abs(d);
  const t = a < 3600e3 ? `${Math.max(1, Math.round(a / 60e3))} menit` : a < 48 * 3600e3 ? `${Math.round(a / 3600e3)} jam` : `${Math.round(a / 864e5)} hari`;
  return d >= 0 ? `${t} lagi` : `lewat ${t}`;
}
