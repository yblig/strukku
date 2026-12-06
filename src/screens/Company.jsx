// Data perusahaan: logo, nama, alamat, kontak, website, sosial media, izin usaha.
// Hanya bisa diubah di aplikasi Owner (atau mode Lengkap). Di aplikasi Kasir tampil sebagai info saja,
// dan berubah sendiri lewat sinkron saat owner mengubahnya.
import { ImagePlus, Trash2, Lock, Crown, Globe, AtSign as Instagram, Mail, Phone, MapPin, Clock, User, FileBadge, Store } from 'lucide-react';
import { useStore } from '../store.js';
import { toast } from '../ui.js';
import { fx } from '../lib/fx.js';
import { Page, Field, Toggle } from '../components/ui.jsx';
import { pickFile, readDataUrl, resizeImage } from '../lib/share.js';
import { useRole } from '../lib/role.js';
import { SyncBadge } from './SyncScreen.jsx';
import { useSync, syncNow } from '../lib/sync.js';
import { RefreshCw } from 'lucide-react';

export const COMPANY_KEYS = ['storeName', 'header', 'address', 'phone', 'email', 'website', 'instagram', 'ownerName', 'nib', 'openHours', 'showWebOnReceipt'];

export default function Company() {
  const st = useStore(); const s = st.settings; const set = st.setSettings;
  const role = useRole(); const can = role !== 'kasir'; const sy = useSync();
  const pickLogo = async () => {
    const f = await pickFile('image/*'); if (!f) return;
    try { const d = await readDataUrl(f); st.setLogo(await resizeImage(d, 600)); set({ showLogo: true }); fx('success'); toast('Logo dipasang'); }
    catch { toast('Gambar tidak bisa dibuka', { type: 'error' }); }
  };
  const F = ({ k, label, icon: Icon, ph, type = 'text', mode, area, hint }) => (
    <Field label={label} hint={hint}>
      {can ? (area
        ? <textarea className="input" style={{ minHeight: 70 }} value={s[k] || ''} onChange={e => set({ [k]: e.target.value })} placeholder={ph} />
        : <div className="input-wrap"><span className="prefix"><Icon size={18} /></span><input className="input" type={type} inputMode={mode} value={s[k] || ''} onChange={e => set({ [k]: e.target.value })} placeholder={ph} /></div>)
        : <div className="row" style={{ gap: 10, minHeight: 46, padding: '10px 14px', borderRadius: 14, background: 'var(--bg2)' }}><Icon size={18} color="var(--muted)" /><span className={s[k] ? 'bold' : 'muted'} style={{ whiteSpace: 'pre-wrap' }}>{s[k] || '—'}</span></div>}
    </Field>
  );
  return (
    <Page title="Data Perusahaan" sub={can ? 'Muncul di struk, nota & pesan WhatsApp' : 'Hanya bisa diubah di aplikasi Owner'}>
      {!can && <div className="card row" style={{ gap: 12, background: 'var(--accent-soft)', boxShadow: 'none', marginBottom: 12 }}>
        <Lock size={22} color="#C27C00" /><div className="small"><b>Dikunci untuk kasir.</b> Data ini diatur pemilik di aplikasi <b>StrukKu Owner</b> dan ikut berubah otomatis lewat sinkron.</div>
      </div>}

      {sy.store && <div className="card row" style={{ gap: 10, marginBottom: 12, padding: '10px 14px', boxShadow: 'none', background: 'var(--bg2)' }}>
        <div className="grow"><SyncBadge compact /><div className="tiny muted mt8">{can ? 'Terkirim otomatis 15 detik setelah selesai mengubah. Di HP kasir muncul paling lama 5 menit, atau tekan Sinkron di sana.' : 'Data baru dari owner dicek tiap 5 menit.'}</div></div>
        <button className="btn sm primary" disabled={sy.busy} onClick={async () => { const r = await syncNow(); if (r.ok) { fx('success'); toast(can ? 'Terkirim ke HP kasir' : 'Data terbaru diambil'); } else toast(r.error, { type: 'error' }); }}><RefreshCw size={16} /> {can ? 'Kirim' : 'Ambil'}</button>
      </div>}
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ width: 110, height: 110, borderRadius: 26, background: '#fff', border: '1.5px dashed var(--line)', display: 'grid', placeItems: 'center', overflow: 'hidden', margin: '0 auto' }}>
          {st.logo ? <img src={st.logo} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <Store size={40} color="var(--muted)" />}
        </div>
        <div className="bold mt12" style={{ fontSize: '1.2rem' }}>{s.storeName || 'Nama usaha'}</div>
        {s.header && <div className="small muted">{s.header}</div>}
        {can && <div className="row gap8 mt12" style={{ justifyContent: 'center' }}>
          <button className="btn soft sm" onClick={pickLogo}><ImagePlus size={18} /> {st.logo ? 'Ganti logo' : 'Pasang logo'}</button>
          {st.logo && <button className="btn ghost sm" style={{ color: 'var(--expense)' }} onClick={() => { st.setLogo(null); fx('remove'); }}><Trash2 size={18} /> Hapus</button>}
        </div>}
      </div>

      <div className="section-title">Identitas</div>
      <div className="card">
        {F({ k: "storeName", label: "Nama usaha", icon: Store, ph: "Contoh: Disha Laundry", })}
        {F({ k: "header", label: "Slogan / keterangan singkat", icon: FileBadge, ph: "Contoh: Bersih, wangi, rapi", hint: "Tercetak di bawah nama pada struk", })}
        {F({ k: "ownerName", label: "Nama pemilik", icon: User, ph: "Contoh: Bu Disha", })}
        {F({ k: "nib", label: "NIB / izin usaha (opsional)", icon: FileBadge, ph: "Nomor Induk Berusaha", })}
      </div>

      <div className="section-title">Alamat & jam buka</div>
      <div className="card">
        {F({ k: "address", label: "Alamat", icon: MapPin, ph: "Tegallinggah - Karangasem", area: true })}
        {F({ k: "openHours", label: "Jam buka", icon: Clock, ph: "Setiap hari 07.00 - 20.00", })}
      </div>

      <div className="section-title">Kontak & online</div>
      <div className="card">
        {F({ k: "phone", label: "No. telepon / WhatsApp", icon: Phone, ph: "08123682024 / 085237870132", mode: "tel", })}
        {F({ k: "email", label: "Email", icon: Mail, ph: "dishalaundry@gmail.com", type: "email", mode: "email", })}
        {F({ k: "website", label: "Website", icon: Globe, ph: "dishalaundry.com", mode: "url", })}
        {F({ k: "instagram", label: "Instagram", icon: Instagram, ph: "@dishalaundry", })}
        {can && <div className="row" style={{ padding: '6px 0' }}>
          <div className="grow"><div className="bold">Cetak website & Instagram di struk</div><div className="tiny muted">Di bawah no. telepon</div></div>
          <Toggle on={s.showWebOnReceipt !== false} onChange={v => set({ showWebOnReceipt: v })} />
        </div>}
      </div>
      {can && <div className="tiny muted mt12" style={{ lineHeight: 1.5 }}><Crown size={12} style={{ verticalAlign: -2 }} /> Perubahan di sini dikirim ke HP kasir saat sinkron. Nomor nota tetap diatur di Tampilan Struk.</div>}
    </Page>
  );
}
