// Layar sinkron: sambungkan HP kasir dan HP owner dengan kode toko.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { RefreshCw, Cloud, CloudOff, Copy, Share2, Link2, Unlink, ScanLine, Store, Smartphone, Crown, ShoppingBag, Check, Loader2, Wifi } from 'lucide-react';
import { useStore } from '../store.js';
import { nav, toast, confirmDialog } from '../ui.js';
import { fx } from '../lib/fx.js';
import { relDay, fmtTime } from '../lib/format.js';
import { Page, Field } from '../components/ui.jsx';
import { useSync, syncNow, createStore, joinStore, unlink, prettyPair, parsePair } from '../lib/sync.js';
import { useRole, FORCED_ROLE, ROLE_NAME } from '../lib/role.js';
import { ScanSheet } from './Extras.jsx';

const ago = t => { if (!t) return 'belum pernah'; const m = Math.floor((Date.now() - t) / 60e3); return m < 1 ? 'baru saja' : m < 60 ? `${m} menit lalu` : `${relDay(t)} ${fmtTime(t)}`; };

export function SyncBadge({ compact }) {
  const sy = useSync();
  if (!sy.store) return null;
  const color = sy.error ? 'var(--expense)' : sy.pending ? 'var(--accent)' : 'var(--income)';
  return (
    <button onClick={() => { fx('tap'); syncNow(); }} className="row tiny bold" style={{ gap: 6, color, background: `color-mix(in srgb, ${color} 12%, var(--surface))`, borderRadius: 12, padding: compact ? '4px 8px' : '6px 10px' }}>
      {sy.busy ? <Loader2 size={14} className="spin" /> : sy.error ? <CloudOff size={14} /> : <Cloud size={14} />}
      {sy.busy ? 'Sinkron…' : sy.error ? 'Gagal sinkron' : sy.pending ? `${sy.pending} belum terkirim` : `Sinkron ${ago(sy.last)}`}
    </button>
  );
}

function PairInput({ onDone }) {
  const [code, setCode] = useState(''); const [scan, setScan] = useState(false); const [busy, setBusy] = useState(false);
  const role = useRole();
  const go = async c => {
    const v = c ?? code; if (!parsePair(v).store) { toast('Kode sambung harus 24 huruf/angka', { type: 'error' }); return; }
    const hasData = useStore.getState().sales.length > 0;
    let replace = true;
    if (hasData && role !== 'owner') {
      replace = await confirmDialog({ title: 'Data di HP ini diganti?', message: 'HP ini sudah punya transaksi. Pilih Ganti untuk memakai data toko saja. Batal = data HP ini digabung ke toko.', ok: 'Ganti dengan data toko', cancel: 'Gabungkan' });
    }
    setBusy(true);
    try { const r = await joinStore(v, { replace }); fx('success'); toast(`Tersambung! ${r.got} data diterima`); onDone?.(); }
    catch (e) { fx('error'); toast(e.message, { type: 'error', duration: 4500 }); }
    finally { setBusy(false); }
  };
  return (
    <>
      <Field label="Kode sambung dari HP kasir" hint="Ada di HP kasir: Menu → Sinkron Kasir & Owner">
        <input className="input" style={{ fontFamily: 'JetBrains Mono, monospace', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '.04em' }} value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXX" />
      </Field>
      <div className="row gap8">
        <button className="btn soft" style={{ flex: 'none' }} onClick={() => setScan(true)}><ScanLine size={20} /> Scan QR</button>
        <button className="btn primary grow" disabled={busy || !code.trim()} onClick={() => go()}>{busy ? <Loader2 size={20} className="spin" /> : <Link2 size={20} />} Sambungkan</button>
      </div>
      <ScanSheet open={scan} onClose={() => setScan(false)} onCode={c => { setScan(false); setCode(c); go(c); }} />
    </>
  );
}

// Layar pertama aplikasi Owner sebelum tersambung
export function OwnerConnect() {
  return (
    <div className="page">
      <div className="scroll"><div className="pad" style={{ paddingTop: 'calc(var(--safe-top) + 30px)' }}>
        <div style={{ width: 84, height: 84, borderRadius: 26, background: 'linear-gradient(150deg, var(--primary-2), var(--primary-dark))', display: 'grid', placeItems: 'center', margin: '0 auto' }}><Crown size={42} color="#fff" /></div>
        <h1 style={{ textAlign: 'center', fontSize: '1.6rem', margin: '18px 0 6px' }}>StrukKu Owner</h1>
        <div className="muted" style={{ textAlign: 'center', lineHeight: 1.5, marginBottom: 22 }}>Pantau penjualan, nota, pemasukan & pengeluaran dari HP kasir, di mana saja.</div>
        <div className="card">
          <div className="bold" style={{ marginBottom: 10 }}>Cara menyambung</div>
          {[['Buka aplikasi StrukKu Kasir', 'di HP kasir / HP laundry'], ['Menu → Sinkron Kasir & Owner', 'lalu ketuk Aktifkan sinkron'], ['Scan QR atau ketik kodenya', 'di bawah ini']].map(([t, s], i) => (
            <div key={i} className="row" style={{ gap: 12, padding: '6px 0' }}><span style={{ width: 28, height: 28, borderRadius: 14, background: 'var(--primary-soft)', color: 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 800, flex: 'none' }}>{i + 1}</span><div><div className="bold small">{t}</div><div className="tiny muted">{s}</div></div></div>))}
        </div>
        <div className="card mt12"><PairInput /></div>
      </div></div>
    </div>
  );
}

// Menu → Sinkron Kasir & Owner
export function SyncSettings() {
  const sy = useSync(); const role = useRole(); const s = useStore(st => st.settings); const set = useStore(st => st.setSettings);
  const [qr, setQr] = useState(null); const [busy, setBusy] = useState(false);
  const code = prettyPair();
  useEffect(() => { if (code) QRCode.toDataURL(code.replace(/-/g, ''), { margin: 1, width: 360 }).then(setQr).catch(() => setQr(null)); else setQr(null); }, [code]);
  const activate = async () => {
    if (!navigator.onLine) { toast('Butuh internet untuk mengaktifkan', { type: 'error' }); return; }
    setBusy(true);
    try { const r = await createStore(); if (!r.ok) throw new Error(r.error); fx('success'); toast('Sinkron aktif. Sambungkan HP owner pakai kode di bawah'); }
    catch (e) { fx('error'); toast(e.message, { type: 'error', duration: 4500 }); }
    finally { setBusy(false); }
  };
  const share = async () => {
    const text = `Kode sambung StrukKu ${s.storeName}:\n${code}\n\nBuka StrukKu Owner → masukkan kode ini.`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(code); toast('Kode disalin'); } } catch { /* batal */ }
  };
  const doUnlink = async () => {
    if (!(await confirmDialog({ title: 'Putuskan sinkron?', message: 'Data di HP ini tetap ada, tapi tidak lagi terkirim / diterima dari HP lain.', ok: 'Putuskan', danger: true }))) return;
    unlink(); fx('remove'); toast('Sinkron diputus');
  };
  return (
    <Page title="Sinkron Kasir & Owner" sub={sy.store ? `Toko ${sy.store}` : 'Hubungkan beberapa HP'}>
      {!FORCED_ROLE && <>
        <div className="section-title" style={{ marginTop: 0 }}>HP ini dipakai sebagai</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 6 }}>
          {[['full', Smartphone, 'Lengkap'], ['kasir', ShoppingBag, 'Kasir'], ['owner', Crown, 'Owner']].map(([k, I, l]) => (
            <button key={k} className="card col" onClick={() => { fx('tap'); set({ role: k }); }} style={{ alignItems: 'center', gap: 6, padding: 12, boxShadow: role === k ? 'inset 0 0 0 2.5px var(--primary)' : undefined }}>
              <I size={24} color={role === k ? 'var(--primary)' : 'var(--muted)'} /><span className="small bold">{l}</span>
            </button>))}
        </div>
        <div className="tiny muted" style={{ marginBottom: 6 }}>{role === 'kasir' ? 'Kasir: jualan & cucian, tanpa keuangan, laporan & arsip nota lama.' : role === 'owner' ? 'Owner: lihat semua nota, laporan & keuangan, atur harga. Tanpa kasir.' : 'Lengkap: semua fitur di satu HP.'}</div>
      </>}

      {!sy.store ? (
        role === 'owner' ? <div className="card mt12"><PairInput /></div> : <>
          <div className="card mt12" style={{ textAlign: 'center' }}>
            <Cloud size={44} color="var(--primary)" />
            <div className="bold mt8" style={{ fontSize: '1.1rem' }}>Sinkron belum aktif</div>
            <div className="small muted mt8" style={{ lineHeight: 1.5 }}>Aktifkan di HP kasir. Data penjualan, cucian, pelanggan, produk & keuangan dikirim ke penyimpanan online, lalu HP owner bisa melihatnya.</div>
            <button className="btn primary block lg mt16" disabled={busy} onClick={activate}>{busy ? <Loader2 size={20} className="spin" /> : <Wifi size={20} />} Aktifkan sinkron</button>
          </div>
          <div className="section-title">Sudah punya kode toko?</div>
          <div className="card"><PairInput /></div>
        </>
      ) : <>
        <div className="card mt12">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div><div className="bold">{sy.name || s.storeName}</div><div className="tiny muted">Terakhir sinkron {ago(sy.last)}</div></div>
            <button className="btn sm primary" disabled={sy.busy} onClick={async () => { const r = await syncNow(); if (r.ok) { fx('success'); toast(`Sinkron selesai · ${r.sent} dikirim, ${r.got} diterima`); } else toast(r.error, { type: 'error' }); }}>{sy.busy ? <Loader2 size={17} className="spin" /> : <RefreshCw size={17} />} Sinkron</button>
          </div>
          {sy.error && <div className="small bold red mt8">⚠ {sy.error}</div>}
          {!!sy.pending && !sy.busy && <div className="tiny bold mt8" style={{ color: '#C27C00' }}>{sy.pending} perubahan menunggu dikirim</div>}
          <div className="tiny muted mt8">{role === 'kasir' ? 'Nota dikirim tiap 10 menit & saat aplikasi ditutup. Data dari owner dicek tiap 5 menit.' : 'Perubahan dikirim 15 detik setelah selesai mengubah. Data baru dicek tiap 5 menit & saat aplikasi dibuka.'} Ketuk Sinkron untuk langsung.</div>
        </div>

        {role !== 'owner' && <>
          <div className="section-title">Sambungkan HP owner</div>
          <div className="card" style={{ textAlign: 'center' }}>
            {qr && <img src={qr} alt="QR kode sambung" style={{ width: 210, height: 210, background: '#fff', borderRadius: 14, padding: 8 }} />}
            <div className="num bold mt8" style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: '.95rem', wordBreak: 'break-all' }}>{code}</div>
            <div className="tiny muted mt8">Di HP owner: buka StrukKu Owner → scan QR ini atau ketik kodenya. Jangan bagikan ke orang lain.</div>
            <div className="row gap8 mt12">
              <button className="btn soft grow" onClick={async () => { try { await navigator.clipboard.writeText(code); toast('Kode disalin'); } catch { toast('Tidak bisa menyalin', { type: 'error' }); } }}><Copy size={18} /> Salin</button>
              <button className="btn soft grow" onClick={share}><Share2 size={18} /> Bagikan</button>
            </div>
          </div>
        </>}

        {sy.devices && Object.keys(sy.devices).length > 0 && <>
          <div className="section-title">HP yang tersambung</div>
          <div className="list">{Object.entries(sy.devices).sort((a, b) => b[1].at - a[1].at).map(([d, v]) => (
            <div key={d} className="li"><div className="ic" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>{v.role === 'owner' ? <Crown size={20} /> : <ShoppingBag size={20} />}</div>
              <div className="grow"><div className="t">{d}{d === sy.device ? ' (HP ini)' : ''}</div><div className="s">{ROLE_NAME[v.role] || 'HP'} · kirim data {ago(v.at)}</div></div></div>))}</div>
        </>}

        <button className="btn ghost block mt16" style={{ color: 'var(--expense)' }} onClick={doUnlink}><Unlink size={19} /> Putuskan sinkron di HP ini</button>
      </>}
      <div className="tiny muted mt16" style={{ lineHeight: 1.5 }}>Yang ikut sinkron: penjualan, cucian, pelanggan, produk & harga, kategori, keuangan, kasbon, shift, promo, dan pengaturan toko. Printer, tampilan, PIN, dan foto barang tetap di masing-masing HP.</div>
    </Page>
  );
}
