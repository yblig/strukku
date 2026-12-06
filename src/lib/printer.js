// Bluetooth thermal printer service. Uses the native BtPrinter plugin on Android
// (classic Bluetooth SPP) and Web Bluetooth (BLE) in Chrome/Edge di browser.
// iPhone Safari tidak punya Web Bluetooth → jatuh ke cetak gambar (WebPrint).
import { Capacitor, registerPlugin } from '@capacitor/core';
import { create } from 'zustand';
import { useStore } from '../store.js';
import { encodeEscPos, prepareImages, renderReceiptCanvas } from './receipt.js';

const Bt = registerPlugin('BtPrinter');
export const isNative = Capacitor.isNativePlatform();
export const webBt = !isNative && typeof navigator !== 'undefined' && !!navigator.bluetooth;
export const canBt = isNative || webBt;

export const usePrinter = create(() => ({ state: 'idle', name: null, address: null, error: null, busy: false }));
const setP = patch => usePrinter.setState(patch);

const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------- Web Bluetooth (BLE) ----------
// Layanan BLE yang dipakai printer thermal murah (RPP02N, MTP-II, Xprinter, Panda, PeriPage, dll)
const u16 = x => `0000${x}-0000-1000-8000-00805f9b34fb`;
const BLE_SERVICES = [
  u16('18f0'), u16('ff00'), u16('ffe0'), u16('fee7'), u16('ae30'), u16('ff80'), u16('fff0'), u16('ffb0'), u16('af30'),
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2', '49535343-fe7d-4ae5-8fa9-9fafd205e455', '000018f0-0000-1000-8000-00805f9b34fb'
];
const web = { device: null, ch: null, chunk: 180 };
const looksPrinter = n => /print|pos|rpp|mtp|xp-|zj|pt-?2|thermal|panda|eppos|iware|bluetooth printer|blue ?tooth|58|80|peri|cat|gb0|bt-/i.test(n || '');

function webLost() {
  web.ch = null;
  if (usePrinter.getState().state === 'connected') setP({ state: 'idle' });
}
async function webOpen(device) {
  if (web.device && web.device !== device) web.device.removeEventListener('gattserverdisconnected', webLost);
  web.device = device;
  device.removeEventListener('gattserverdisconnected', webLost);
  device.addEventListener('gattserverdisconnected', webLost);
  let server; let lastErr;
  for (let i = 0; i < 3; i++) { try { server = await device.gatt.connect(); break; } catch (e) { lastErr = e; await wait(600); } }
  if (!server) throw lastErr || new Error('Gagal menyambung');
  const services = await server.getPrimaryServices().catch(() => []);
  let pick = null;
  for (const svc of services) {
    const chars = await svc.getCharacteristics().catch(() => []);
    for (const c of chars) {
      if (c.properties.writeWithoutResponse || c.properties.write) {
        // utamakan writeWithoutResponse (lebih cepat), dan karakteristik "2af1"/"ff02" yang umum
        const score = (c.properties.writeWithoutResponse ? 2 : 1) + (/2af1|ff02|ffe1|bef8161b|49535343-8841/i.test(c.uuid) ? 2 : 0);
        if (!pick || score > pick.score) pick = { c, score };
      }
    }
  }
  if (!pick) { try { device.gatt.disconnect(); } catch { /* */ } const e = new Error('Perangkat ini bukan printer struk (tidak bisa dikirimi data).'); e.code = 'NOT_PRINTER'; throw e; }
  web.ch = pick.c; web.chunk = 180;
  return device.name || 'Printer Bluetooth';
}
async function webWrite(bytes) {
  const c = web.ch; if (!c) { const e = new Error('Printer belum tersambung.'); e.code = 'NOT_CONNECTED'; throw e; }
  const noResp = c.properties.writeWithoutResponse;
  const send = v => (noResp && c.writeValueWithoutResponse ? c.writeValueWithoutResponse(v) : c.writeValueWithResponse ? c.writeValueWithResponse(v) : c.writeValue(v));
  let i = 0;
  while (i < bytes.length) {
    const part = bytes.slice(i, i + web.chunk);
    try { await send(part); }
    catch (e) {
      // potongan terlalu besar untuk printer ini → kecilkan lalu coba lagi
      if (web.chunk > 20) { web.chunk = web.chunk > 100 ? 100 : 20; continue; }
      throw e;
    }
    i += part.length;
    if (noResp) await wait(web.chunk > 100 ? 18 : 8);
  }
}
/** Buka pemilih perangkat Bluetooth Chrome. Harus dipanggil dari ketukan tombol. */
export async function webChoose() {
  let device;
  try { device = await navigator.bluetooth.requestDevice({ acceptAllDevices: true, optionalServices: BLE_SERVICES }); }
  catch (e) { if (e?.name === 'NotFoundError') { const x = new Error('Tidak ada printer yang dipilih.'); x.code = 'CANCEL'; throw x; } throw e; }
  return connect(device.id, device.name || 'Printer Bluetooth', device);
}
async function webSaved(id) {
  if (web.device && web.device.id === id) return web.device;
  if (!navigator.bluetooth.getDevices) return null;
  const list = await navigator.bluetooth.getDevices().catch(() => []);
  return list.find(d => d.id === id) || null;
}

function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function errText(e) {
  const code = e?.code; const msg = e?.message || String(e);
  if (code === 'OFF') return 'Bluetooth masih mati. Nyalakan dulu Bluetooth HP.';
  if (code === 'DENIED') return 'Izin Bluetooth belum diberikan. Izinkan "Perangkat di sekitar" untuk StrukKu.';
  if (code === 'UNSUPPORTED') return 'HP ini tidak punya Bluetooth.';
  if (code === 'NOT_CONNECTED') return 'Printer belum tersambung.';
  if (e?.name === 'NetworkError') return 'Printer tidak terjangkau. Pastikan printer menyala dan dekat HP, lalu coba lagi.';
  if (e?.name === 'SecurityError') return 'Browser memblokir Bluetooth. Ketuk tombol Cari printer lagi.';
  if (e?.name === 'NotFoundError') return 'Tidak ada printer yang dipilih.';
  return msg;
}

export async function status() {
  if (webBt) {
    const enabled = navigator.bluetooth.getAvailability ? await navigator.bluetooth.getAvailability().catch(() => true) : true;
    const on = !!(web.ch && web.device?.gatt?.connected);
    return { supported: true, enabled, granted: true, connected: on, address: on ? web.device.id : null, name: on ? web.device.name : null, web: true };
  }
  if (!isNative) return { supported: false, enabled: false, granted: false, connected: false };
  return Bt.status();
}
export async function requestAccess() { if (!isNative) return { granted: true }; return Bt.requestAccess(); }
export async function enableBluetooth() { if (isNative) await Bt.enable(); }
export async function openBtSettings() { if (isNative) await Bt.openSettings(); }

export async function listDevices() {
  if (!isNative) {
    // browser tidak bisa daftar perangkat berpasangan; tampilkan printer yang pernah diizinkan
    if (!webBt || !navigator.bluetooth.getDevices) return [];
    const list = await navigator.bluetooth.getDevices().catch(() => []);
    return list.map(d => ({ name: d.name || 'Printer Bluetooth', address: d.id, printer: true }));
  }
  const r = await Bt.listPaired();
  return (r.devices || []).sort((a, b) => (b.printer ? 1 : 0) - (a.printer ? 1 : 0));
}

export async function connect(address, name, device = null) {
  setP({ state: 'connecting', error: null, address, name });
  try {
    if (webBt) {
      const d = device || await webSaved(address);
      if (!d) { const e = new Error('Cari printer dulu lewat tombol "Cari printer Bluetooth".'); e.code = 'NEED_PICK'; throw e; }
      name = await webOpen(d);
    } else if (!isNative) { const e = new Error('Browser ini tidak mendukung Bluetooth.'); e.code = 'UNSUPPORTED'; throw e; }
    else { const r = await Bt.connect({ address }); name = r.name || name; }
    setP({ state: 'connected', name, address, error: null });
    useStore.getState().setSettings({ printerAddress: address, printerName: name });
    return true;
  } catch (e) {
    setP({ state: 'error', error: errText(e) });
    throw e;
  }
}
export async function disconnect() {
  if (webBt) { web.ch = null; try { web.device?.gatt?.disconnect(); } catch { /* */ } }
  else if (isNative) await Bt.disconnect().catch(() => {});
  setP({ state: 'idle' });
}
export async function forget() {
  const d = web.device;
  await disconnect();
  if (webBt && d?.forget) await d.forget().catch(() => {});
  if (webBt) web.device = null;
  useStore.getState().setSettings({ printerAddress: null, printerName: null });
  setP({ name: null, address: null });
}

export async function autoConnect() {
  const s = useStore.getState().settings;
  if (!s.autoConnect || !s.printerAddress) return;
  try {
    const st = await status();
    if (st.connected) { setP({ state: 'connected', name: st.name || s.printerName, address: st.address }); return; }
    if (!st.enabled || !st.granted) return;
    await connect(s.printerAddress, s.printerName);
  } catch { setP({ state: 'idle', error: null }); }
}

async function ensureConnected() {
  const s = useStore.getState().settings;
  if (webBt) {
    if (web.ch && web.device?.gatt?.connected) return;
    const d = s.printerAddress ? await webSaved(s.printerAddress) : null;
    if (d) { try { await connect(d.id, d.name || s.printerName, d); return; } catch { /* pilih ulang */ } }
    await webChoose(); // butuh ketukan; printBlocks selalu dipanggil dari tombol
    return;
  }
  const st = await status().catch(() => ({}));
  if (st.connected) return;
  if (!s.printerAddress) { const e = new Error('Belum ada printer. Pilih printer di menu Printer Bluetooth.'); e.code = 'NO_PRINTER'; throw e; }
  if (st.enabled === false) { const e = new Error('Bluetooth mati'); e.code = 'OFF'; throw e; }
  await connect(s.printerAddress, s.printerName);
}

async function writeBytes(bytes) {
  if (webBt) return webWrite(bytes);
  await Bt.write({ data: b64(bytes), chunk: 512, delay: 25 });
}

/** Print blocks. copies → repeated. Throws a friendly Error on failure. */
export async function printBlocks(blocks, { copies = 1, name = 'struk' } = {}) {
  const st = useStore.getState();
  if (!canBt) {
    // iPhone/iPad Safari: tidak ada Web Bluetooth → AirPrint / bagikan gambar struk.
    const imgs = await prepareImages(blocks, st.settings, st.logo);
    const canvas = await renderReceiptCanvas(blocks, imgs, st.settings, 2);
    usePrinter.setState({ webJob: { url: canvas.toDataURL('image/png'), canvas, name } });
    return 'web';
  }
  setP({ busy: true });
  try {
    await ensureConnected();
    const imgs = await prepareImages(blocks, st.settings, st.logo);
    const bytes = encodeEscPos(blocks, imgs, st.settings);
    for (let i = 0; i < Math.max(1, copies); i++) {
      try { await writeBytes(bytes); }
      catch (e) {
        // connection dropped (printer slept) → reconnect once and retry
        if (i === 0 && canBt) { setP({ state: 'idle' }); await connect(st.settings.printerAddress, st.settings.printerName, webBt ? web.device : null); await writeBytes(bytes); }
        else throw e;
      }
      if (i < copies - 1) await wait(900);
    }
  } catch (e) {
    const err = new Error(['NO_PRINTER', 'NEED_PICK', 'NOT_PRINTER', 'CANCEL'].includes(e.code) ? e.message : errText(e)); err.code = e.code || 'PRINT';
    throw err;
  } finally { setP({ busy: false }); }
}
