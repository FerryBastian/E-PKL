import { useAuthStore } from '../stores/auth';

// Toast untuk aksi yang mengirim email atau WhatsApp. Selama pengiriman dimatikan (profil admin dan HRD membawa
// `pengirimanDimatikan`), pesannya hanya dicatat dan ditahan, jadi kalimat "dikirim" diganti (audit 2026-11-19).
export function sentOrHeld(sent, held) {
  return useAuthStore().user?.pengirimanDimatikan ? held : sent;
}
