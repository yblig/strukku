import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Banknote, QrCode, Landmark, Smartphone, HandCoins, Printer, Check, User, Wallet, Copy } from 'lucide-react';
import { useStore, calcCart } from '../store.js';
import { nav, toast } from '../ui.js';
import { rp } from '../lib/format.js';
import { fx } from '../lib/fx.js';
import { Page, Field, MoneyInput } from '../components/ui.jsx';
import { CustomerPicker, pickCustomer } from '../components/CustomerPicker.jsx';

const M = [
  { id: 'cash', name: 'Tunai', icon: Banknote },
  { id: 'qris', name: 'QRIS', icon: QrCode },
  { id: 'transfer', name: 'Transfer', icon: Landmark },
  { id: 'ewallet', name: 'E-Wallet', icon: Smartphone },
  { id: 'saldo', name: 'Saldo', icon: Wallet },
  { id: 'debt', name: 'Kasbon', icon: HandCoins }
];

export function suggestions(total, quick) {
  const set = new Set();
  [1000, 2000, 5000, 10000, 20000, 50000, 100000].forEach(step => { const v = Math.ceil(total / step) * step; if (v > total) set.add(v); });
  quick.forEach(v => { if (v > total) set.add(v); });
  return [...set].sort((a, b) => a - b).slice(0, 5);
}

export default function Payment() {
  const cart = useStore(s => s.cart); const s = useStore(st => st.settings);
  const c = calcCart(cart, s);
  const [method, setMethod] = useState('cash');
  const [paid, setPaid] = useState(0);
  const [dp, setDp] = useState(0);
  const [cust, setCust] = useState(cart.customer || '');
  const [pickOpen, setPickOpen] = useState(false);
  const sug = useMemo(() => suggestions(c.total, s.quickCash || []), [c.total]);
  const change = paid - c.total;
  const isCash = method === 'cash', isDebt = method === 'debt', isSaldo = method === 'saldo';
  const qris = useStore(st => st.qris);
  const custObj = useStore(st => (cart.customerId ? st.customers.find(x => x.id === cart.customerId) : null));
  const bal = custObj?.balance || 0;
  const canPay = c.lines.length > 0 && (isDebt ? dp < c.total : isCash ? paid >= c.total : isSaldo ? !!custObj && bal >= c.total : true);

  const pay = print => {
    if (!canPay) return;
    if (isDebt && cust.trim() !== (cart.customer || '')) useStore.getState().setCart({ customer: cust.trim() });
    const sale = useStore.getState().checkout({ method: isDebt ? 'cash' : method, paid: isDebt ? dp : isCash ? paid : c.total, debt: isDebt });
    fx('cash');
    nav.replace('done', { saleId: sale.id, print });
  };

  if (!c.lines.length) return <Page title="Pembayaran"><div className="empty"><h3>Pesanan kosong</h3><button className="btn primary" onClick={() => nav.pop()}>Kembali ke Kasir</button></div></Page>;

  return (
    <Page title="Pembayaran" sub={`${c.qty} barang${cart.customer ? ' · ' + cart.customer : ''}`}
      footer={
        <div className="col gap8">
          {isCash && paid > 0 && paid < c.total && <div className="small bold red" style={{ textAlign: 'center' }}>Uang kurang {rp(c.total - paid)}</div>}
          <div className="row gap12">
            <button className="btn outline" style={{ flex: '0 0 auto' }} disabled={!canPay} onClick={() => pay(false)}><Check size={20} /> Simpan</button>
            <button className="btn primary lg grow" disabled={!canPay} onClick={() => pay(true)}><Printer size={21} /> Bayar & Cetak</button>
          </div>
        </div>
      }>
      <motion.div initial={{ scale: 0.96, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="card" style={{ textAlign: 'center', padding: '20px 16px' }}>
        <div className="small bold muted">Total yang harus dibayar</div>
        <div className="num" style={{ fontSize: '2.4rem', fontWeight: 800, letterSpacing: '-.02em', marginTop: 4 }}>{rp(c.total)}</div>
        {(c.discount > 0 || c.tax > 0 || c.service > 0) && <div className="small muted mt8">
          Subtotal {rp(c.subtotal)}{c.discount ? ` · Diskon -${rp(c.discount)}` : ''}{c.service ? ` · Layanan ${rp(c.service)}` : ''}{c.tax ? ` · Pajak ${rp(c.tax)}` : ''}
        </div>}
      </motion.div>

      <div className="section-title">Cara bayar</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        {M.map(m => (m.id === 'debt' && s.trackOrders ? { ...m, name: 'Bayar Nanti' } : m)).map(m => {
          const on = method === m.id; const Icon = m.icon;
          return (
            <motion.button key={m.id} whileTap={{ scale: 0.93 }} onClick={() => { fx('tap'); setMethod(m.id); }}
              className="col" style={{ alignItems: 'center', gap: 6, padding: '12px 2px', borderRadius: 18, background: on ? 'var(--primary)' : 'var(--surface)', color: on ? 'var(--on-primary)' : 'var(--text)', boxShadow: on ? '0 6px 16px color-mix(in srgb, var(--primary) 35%, transparent)' : 'var(--shadow)', transition: 'background .15s' }}>
              <Icon size={24} /><span className="tiny bold">{m.name}</span>
            </motion.button>
          );
        })}
      </div>

      {isCash && <>
        <div className="section-title">Uang diterima</div>
        <MoneyInput value={paid} onChange={setPaid} big autoFocus={false} />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginTop: 10 }}>
          <button className={'btn sm ' + (paid === c.total ? 'primary' : 'soft')} onClick={() => { fx('tap'); setPaid(c.total); }}>Uang pas</button>
          {sug.map(v => <button key={v} className={'btn sm ' + (paid === v ? 'primary' : 'outline')} onClick={() => { fx('tap'); setPaid(v); }}>{rp(v, false)}</button>)}
        </div>
        <motion.div animate={{ scale: paid >= c.total && paid > 0 ? [1, 1.03, 1] : 1 }} key={paid} className="card mt16 row" style={{ justifyContent: 'space-between', background: paid >= c.total && paid > 0 ? 'var(--income-soft)' : 'var(--surface)' }}>
          <span className="bold">Kembalian</span>
          <span className="num" style={{ fontSize: '1.6rem', fontWeight: 800, color: paid >= c.total && paid > 0 ? 'var(--income)' : 'var(--muted)' }}>{paid >= c.total ? rp(change) : '—'}</span>
        </motion.div>
      </>}

      {method === 'qris' && qris && (
        <div className="card mt16" style={{ textAlign: 'center', background: '#fff' }}>
          <div className="bold" style={{ color: '#111' }}>Scan untuk bayar {rp(c.total)}</div>
          <img src={qris} alt="QRIS" style={{ width: '100%', maxWidth: 340, marginTop: 8, borderRadius: 12 }} />
        </div>
      )}
      {method === 'transfer' && s.bankInfo && (
        <div className="card mt16">
          <div className="bold">Rekening tujuan</div>
          {s.bankInfo.split('\n').filter(Boolean).map((l, i) => <div key={i} className="row mt8" style={{ gap: 8 }}><span className="grow num bold">{l}</span><button className="icon-btn" onClick={async () => { const n = (l.match(/\d[\d\s-]{5,}/) || [l])[0].replace(/\D/g, ''); try { await navigator.clipboard.writeText(n); toast('No. rekening disalin'); } catch { /* */ } }}><Copy size={18} /></button></div>)}
        </div>
      )}
      {isSaldo && (
        <div className="card mt16" style={{ background: custObj && bal >= c.total ? 'var(--income-soft)' : 'var(--expense-soft)', boxShadow: 'none' }}>
          {!custObj ? <><div className="bold">Pilih pelanggan dulu</div><div className="small muted mt8">Bayar pakai saldo hanya untuk pelanggan tersimpan yang punya deposit.</div><button className="btn soft sm mt12" onClick={() => setPickOpen(true)}><User size={18} /> Pilih pelanggan</button></>
            : <><div className="row" style={{ justifyContent: 'space-between' }}><span className="bold">Saldo {custObj.name}</span><span className="bold num">{rp(bal)}</span></div>
              {bal >= c.total ? <div className="small mt8">Sisa saldo setelah bayar: <b className="num">{rp(bal - c.total)}</b></div> : <div className="small bold red mt8">Saldo kurang {rp(c.total - bal)}. Isi saldo dulu di halaman pelanggan.</div>}</>}
        </div>
      )}
      {(method === 'qris' || method === 'transfer' || method === 'ewallet') && (
        <div className="card mt16" style={{ background: 'var(--info-soft)', boxShadow: 'none' }}>
          <div className="bold">Pastikan uang sudah masuk</div>
          <div className="small muted mt8">Cek notifikasi {method === 'qris' ? 'QRIS' : method === 'transfer' ? 'rekening bank' : 'dompet digital'} Anda sebesar <b className="num">{rp(c.total)}</b> sebelum menekan bayar.</div>
        </div>
      )}

      {isDebt && <>
        <div className="card mt16" style={{ background: 'var(--accent-soft)', boxShadow: 'none' }}>
          <div className="bold">{s.trackOrders ? 'Bayar nanti (saat ambil)' : 'Kasbon / bayar nanti'}</div>
          <div className="small muted mt8">{s.trackOrders ? 'Pelanggan membayar saat mengambil pesanan. Bisa juga bayar DP dulu di bawah.' : 'Transaksi dicatat sebagai utang pelanggan. Anda bisa melunasinya nanti dari menu Kasbon.'}</div>
        </div>
        <div className="mt16">
          <Field label="Nama pelanggan (opsional)" hint="Boleh kosong, transaksi dicari pakai no. nota">
            <div className="row gap8"><div className="input-wrap grow"><span className="prefix"><User size={18} /></span><input className="input" value={cust} onChange={e => { setCust(e.target.value); useStore.getState().setCart({ customerId: null }); }} placeholder="Contoh: Pak Budi" /></div>
              <button className="btn soft" style={{ height: 54 }} onClick={() => setPickOpen(true)}>Pilih</button></div>
          </Field>
          <Field label="Bayar sebagian sekarang (opsional)" hint={dp ? `Sisa utang ${rp(Math.max(0, c.total - dp))}` : 'Kosongkan jika belum bayar sama sekali'}>
            <MoneyInput value={dp} onChange={v => { if (v >= c.total) { toast('Kalau dibayar penuh, pilih Tunai saja', { type: 'error' }); return; } setDp(v); }} />
          </Field>
        </div>
      </>}
      <CustomerPicker open={pickOpen} onClose={() => setPickOpen(false)} onPick={c => { pickCustomer(c); setCust(c ? c.name : ''); }} />
    </Page>
  );
}
