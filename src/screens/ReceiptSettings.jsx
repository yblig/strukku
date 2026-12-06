import { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Trash2, Printer, Loader2, Eye } from 'lucide-react';
import { useStore } from '../store.js';
import { toast, nav, confirmDialog } from '../ui.js';
import { fx } from '../lib/fx.js';
import { buildSaleReceipt, buildTestReceipt, isTableStyle } from '../lib/receipt.js';
import { receiptNo } from '../store.js';
import { printBlocks, usePrinter } from '../lib/printer.js';
import { pickFile, readDataUrl, resizeImage } from '../lib/share.js';
import { Page, Field, Toggle, Seg, ReceiptPaper, Sheet } from '../components/ui.jsx';

export function sampleSale(st) {
  const ps = st.products.slice(0, 3);
  const items = ps.length ? ps.map((p, i) => ({ name: p.name, price: p.price, qty: i + 1, disc: 0, total: p.price * (i + 1) })) : [
    { name: 'Nasi Goreng Spesial', price: 18000, qty: 2, disc: 0, total: 36000 },
    { name: 'Es Teh Manis', price: 4000, qty: 2, disc: 0, total: 8000 }
  ];
  const subtotal = items.reduce((a, i) => a + i.total, 0);
  const service = Math.round(subtotal * st.settings.servicePct / 100);
  const tax = Math.round((subtotal + service) * st.settings.taxPct / 100);
  const total = subtotal + service + tax;
  const paid = Math.ceil(total / 50000) * 50000;
  return { no: `${(st.settings.prefix || 'INV').toUpperCase()}-000000-0001`, date: Date.now(), items, qty: items.reduce((a, i) => a + i.qty, 0), subtotal, discount: 0, service, servicePct: st.settings.servicePct, tax, taxPct: st.settings.taxPct, total, method: 'cash', paid, change: paid - total, status: 'paid', customer: 'Bu Ani', phone: st.settings.trackOrders ? '081234567890' : '', cashier: st.settings.cashier, note: '', due: st.settings.trackOrders ? Date.now() + (st.settings.dueDays || 2) * 864e5 : null };
}

const Row = ({ title, sub, children }) => (
  <div className="row" style={{ padding: '10px 0' }}><div className="grow"><div className="bold">{title}</div>{sub && <div className="tiny muted">{sub}</div>}</div>{children}</div>
);

export default function ReceiptSettings() {
  const st = useStore(); const s = st.settings; const set = st.setSettings;
  const busy = usePrinter(p => p.busy);
  const [full, setFull] = useState(false);
  const blocks = useMemo(() => buildSaleReceipt(sampleSale(st), s, { hasLogo: !!st.logo }), [s, st.logo, st.products]);
  const pickLogo = async () => {
    const f = await pickFile('image/*'); if (!f) return;
    try { const d = await readDataUrl(f); st.setLogo(await resizeImage(d, 600)); set({ showLogo: true }); fx('success'); toast('Logo dipasang'); }
    catch { toast('Gambar tidak bisa dibuka', { type: 'error' }); }
  };
  const test = async () => {
    try { if (await printBlocks(buildTestReceipt(s, { hasLogo: !!st.logo }), { name: 'tes-struk' }) === 'web') return; fx('print'); toast('Tes cetak terkirim'); }
    catch (e) { fx('error'); toast(e.message, { type: 'error' }); if (e.code === 'NO_PRINTER') nav.push('printer'); }
  };
  return (
    <Page title="Tampilan Struk" sub="Perubahan langsung terlihat di pratinjau"
      right={<button className="icon-btn solid" onClick={() => setFull(true)} aria-label="Pratinjau"><Eye size={21} /></button>}
      footer={<button className="btn primary block" disabled={busy} onClick={test}>{busy ? <Loader2 size={20} className="spin" /> : <Printer size={20} />} Tes cetak struk</button>}>
      <div className="card" style={{ background: 'var(--bg2)', boxShadow: 'none', padding: '14px 18px', maxHeight: 360, overflow: 'hidden', position: 'relative' }} onClick={() => setFull(true)}>
        <ReceiptPaper blocks={blocks} />
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 70, background: 'linear-gradient(transparent, var(--bg2))', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', paddingBottom: 10 }}><span className="tag gray" style={{ background: 'var(--surface)' }}>Ketuk untuk lihat penuh</span></div>
      </div>

      <div className="section-title">Identitas toko</div>
      <div className="card">
        <Field label="Nama toko / usaha"><input className="input" value={s.storeName} onChange={e => set({ storeName: e.target.value })} placeholder="Contoh: Warung Bu Ani" /></Field>
        <Field label="Alamat"><textarea className="input" style={{ minHeight: 70 }} value={s.address} onChange={e => set({ address: e.target.value })} placeholder="Jl. Melati No. 5, Banjarmasin" /></Field>
        <Field label="No. telepon / WhatsApp"><input className="input" inputMode="tel" value={s.phone} onChange={e => set({ phone: e.target.value })} placeholder="08xxxxxxxxxx" /></Field>
        <Field label="Teks tambahan di atas (opsional)" hint="Misal: jam buka, Instagram, atau slogan"><input className="input" value={s.header} onChange={e => set({ header: e.target.value })} placeholder="Buka setiap hari 07.00 - 21.00" /></Field>
      </div>

      <div className="section-title">Logo</div>
      <div className="card">
        <div className="row gap12">
          <div style={{ width: 76, height: 76, borderRadius: 18, background: '#fff', border: '1.5px dashed var(--line)', display: 'grid', placeItems: 'center', overflow: 'hidden', flex: 'none' }}>
            {st.logo ? <img src={st.logo} alt="logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <ImagePlus size={28} color="var(--muted)" />}
          </div>
          <div className="grow col gap8">
            <button className="btn soft sm" onClick={pickLogo}><ImagePlus size={18} /> {st.logo ? 'Ganti logo' : 'Pilih logo dari galeri'}</button>
            {st.logo && <button className="btn ghost sm" style={{ color: 'var(--expense)' }} onClick={() => { st.setLogo(null); fx('remove'); }}><Trash2 size={18} /> Hapus logo</button>}
          </div>
        </div>
        {st.logo && <>
          <Row title="Tampilkan logo di struk"><Toggle on={s.showLogo} onChange={v => set({ showLogo: v })} /></Row>
          <Field label={`Lebar logo: ${s.logoWidth}%`}>
            <input type="range" min="25" max="100" step="5" value={s.logoWidth} onChange={e => set({ logoWidth: Number(e.target.value) })} style={{ width: '100%', accentColor: 'var(--primary)', height: 32 }} />
          </Field>
          <Field label="Gaya cetak logo"><Seg value={s.logoMode || 'sharp'} onChange={v => set({ logoMode: v })} options={[{ value: 'sharp', label: 'Tajam (logo)' }, { value: 'photo', label: 'Halus (foto)' }]} /></Field>
          {(s.logoMode || 'sharp') === 'sharp' && <Field label="Ketebalan logo">
            <div className="row gap8"><span className="tiny muted">Tipis</span><input type="range" min="0" max="100" step="5" value={s.logoDark ?? 50} onChange={e => set({ logoDark: Number(e.target.value) })} style={{ flex: 1, accentColor: 'var(--primary)', height: 32 }} /><span className="tiny muted">Tebal</span></div>
          </Field>}
          <div className="tiny muted">Pilih "Tajam" untuk logo/tulisan, "Halus" untuk foto. Logo dengan latar putih memberi hasil paling bagus.</div>
        </>}
      </div>

      <div className="section-title">Footer (bagian bawah struk)</div>
      <div className="card">
        <Field label="Teks footer" hint="Tekan Enter untuk baris baru"><textarea className="input" value={s.footer} onChange={e => set({ footer: e.target.value })} placeholder="Terima kasih, selamat datang kembali!" /></Field>
        <div className="row gap8" style={{ flexWrap: 'wrap' }}>
          {['Terima kasih atas kunjungan Anda', 'Barang yang sudah dibeli tidak dapat dikembalikan', 'Follow IG kami @', 'Selamat menikmati 😊'].map(t => (
            <button key={t} className="chip" style={{ height: 34, fontSize: '.8rem' }} onClick={() => { fx('tap'); set({ footer: (s.footer ? s.footer + '\n' : '') + t }); }}>+ {t}</button>
          ))}
        </div>
        <div className="divider" />
        <Row title="QR code di struk" sub="Untuk link Instagram, WhatsApp, Google Maps, dll"><Toggle on={s.showQr} onChange={v => set({ showQr: v })} /></Row>
        {s.showQr && <>
          <Field label="Isi QR (link atau teks)"><input className="input" value={s.qrText} onChange={e => set({ qrText: e.target.value })} placeholder="https://instagram.com/tokosaya" /></Field>
          <Field label="Tulisan di bawah QR"><input className="input" value={s.qrLabel} onChange={e => set({ qrLabel: e.target.value })} /></Field>
        </>}
      </div>

      <div className="section-title">Isi & kertas</div>
      <div className="card">
        <Field label="Model struk" hint={isTableStyle(s) ? 'Tabel No, Jenis, Banyak, Harga, Total seperti nota laundry' : 'Daftar barang satu per satu seperti struk minimarket'}>
          <Seg value={s.receiptStyle || 'auto'} onChange={v => set({ receiptStyle: v })} options={[{ value: 'auto', label: 'Otomatis' }, { value: 'list', label: 'Daftar' }, { value: 'table', label: 'Tabel (nota)' }]} />
        </Field>
        <Row title="Struk hemat kertas" sub="Tanpa baris kosong & kolom tanda tangan, struk lebih pendek"><Toggle on={!!s.compactReceipt} onChange={v => set({ compactReceipt: v })} /></Row>
        {isTableStyle(s) && <Row title="Kolom tanda tangan" sub="Penerima dan Hormat Kami di bawah nota"><Toggle on={s.showSign !== false} onChange={v => set({ showSign: v })} /></Row>}
        <Field label="Ukuran kertas printer"><Seg value={s.paper} onChange={v => set({ paper: v })} options={[{ value: 58, label: '58 mm (kecil)' }, { value: 80, label: '80 mm (besar)' }]} /></Field>
        <Row title="Tampilkan nama kasir"><Toggle on={s.showCashier} onChange={v => set({ showCashier: v })} /></Row>
        <Row title="Tampilkan nama pelanggan"><Toggle on={s.showCustomer} onChange={v => set({ showCustomer: v })} /></Row>
        <Row title="Nomor antrian" sub="Nomor besar 001, 002… di struk, mulai dari 1 setiap hari"><Toggle on={!!s.queueNo} onChange={v => set({ queueNo: v })} /></Row>
        <Row title="Tulisan “Anda hemat Rp…”" sub="Muncul jika ada diskon atau harga grosir"><Toggle on={s.showSaved !== false} onChange={v => set({ showSaved: v })} /></Row>
        <NotaNumber />
        <Field label="Jumlah salinan setiap cetak"><Seg value={s.copies} onChange={v => set({ copies: v })} options={[{ value: 1, label: '1' }, { value: 2, label: '2' }, { value: 3, label: '3' }]} /></Field>
        <Field label="Jarak kosong setelah struk"><Seg value={s.feedLines} onChange={v => set({ feedLines: v })} options={[{ value: 2, label: 'Pendek' }, { value: 3, label: 'Sedang' }, { value: 5, label: 'Panjang' }]} /></Field>
        {s.paper === 80 && <Row title="Potong kertas otomatis" sub="Untuk printer yang punya pisau (auto-cutter)"><Toggle on={s.autoCut} onChange={v => set({ autoCut: v })} /></Row>}
        <Row title="Cetak otomatis setelah bayar" sub="Struk langsung keluar tanpa menekan Cetak"><Toggle on={s.autoPrint} onChange={v => set({ autoPrint: v })} /></Row>
      </div>

      <Sheet open={full} onClose={() => setFull(false)} title="Pratinjau struk" full>
        <div style={{ background: 'var(--bg2)', borderRadius: 20, padding: '18px 14px' }}><ReceiptPaper blocks={blocks} /></div>
      </Sheet>
    </Page>
  );
}

// Nomor nota: bentuk nomor + nomor berikutnya bisa diubah. Nomor berlanjut terus.
function NotaNumber() {
  const s = useStore(st => st.settings); const set = useStore(st => st.setSettings); const counter = useStore(st => st.counter);
  const sales = useStore(st => st.sales);
  const [next, setNext] = useState(String(counter + 1));
  useEffect(() => { setNext(String(counter + 1)); }, [counter]);
  const n = Number(next) || 0;
  const preview = receiptNo(s, n || counter + 1);
  const dup = n && sales.some(x => x.no === receiptNo(s, n, x.date));
  return (
    <div className="card flat" style={{ marginBottom: 12 }}>
      <div className="bold">Nomor nota</div>
      <div className="tiny muted" style={{ marginBottom: 10 }}>Nomor berlanjut terus, tidak mulai dari 1 setiap hari. Misal hari ini sampai 100, besok lanjut 101.</div>
      <Field label="Bentuk nomor"><Seg value={s.numFormat || 'date'} onChange={v => set({ numFormat: v })} options={[{ value: 'plain', label: 'Angka saja' }, { value: 'date', label: 'Pakai tanggal' }]} /></Field>
      {s.numFormat === 'plain' && <Field label="Jumlah digit"><Seg value={Number(s.numDigits) || 4} onChange={v => set({ numDigits: v })} options={[{ value: 3, label: '001' }, { value: 4, label: '0001' }, { value: 5, label: '00001' }]} /></Field>}
      <Field label="Awalan (opsional)" hint={s.numFormat === 'plain' ? 'Kosongkan kalau cuma mau angka' : 'Kosong = INV'}><input className="input" maxLength={6} value={s.prefix} onChange={e => set({ prefix: e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase() })} placeholder={s.numFormat === 'plain' ? 'Tanpa awalan' : 'INV'} /></Field>
      <Field label="Nomor nota berikutnya" hint="Ubah kalau mau melanjutkan nomor dari nota kertas">
        <div className="row gap8">
          <input className="input num" inputMode="numeric" value={next} onChange={e => setNext(e.target.value.replace(/\D/g, '').slice(0, 7))} />
          <button className="btn primary sm" style={{ height: 54 }} disabled={!n || n === counter + 1} onClick={async () => {
            if (n <= counter && !(await confirmDialog({ title: 'Nomor lebih kecil?', message: `Nomor terakhir yang terpakai ${receiptNo(s, counter)}. Kalau diubah ke ${receiptNo(s, n)} bisa ada nomor kembar.`, ok: 'Tetap ubah' }))) return;
            useStore.getState().setNextNo(n); fx('success'); toast(`Nota berikutnya: ${receiptNo(s, n)}`);
          }}>Simpan</button>
        </div>
      </Field>
      <div className="small">Nota berikutnya: <b className="num">{preview}</b>{dup ? <span className="tiny bold red"> · nomor ini sudah pernah dipakai</span> : null}</div>
    </div>
  );
}
