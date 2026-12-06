// Peran aplikasi: 'kasir' (HP laundry / kasir), 'owner' (HP pemilik), 'full' (semua fitur, satu HP).
// APK kasir & owner dibangun dengan VITE_ROLE sehingga perannya terkunci; di web bisa dipilih.
import { useStore } from '../store.js';
export const FORCED_ROLE = import.meta.env.VITE_ROLE || '';
export const roleOf = (s = useStore.getState().settings) => FORCED_ROLE || s.role || 'full';
export const useRole = () => { const r = useStore(s => s.settings.role); return FORCED_ROLE || r || 'full'; };
export const ROLE_NAME = { full: 'Lengkap', kasir: 'Kasir', owner: 'Owner' };
