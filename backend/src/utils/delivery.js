import { env } from '../config/env.js';

// Kalimat untuk pesan yang berangkat lewat email atau WhatsApp. Selama MESSAGING_PAUSED pesannya hanya dicatat dan ditahan,
// jadi kalimat "dikirim" diganti keterangan bahwa pesannya ditahan (audit 2026-11-19).
export const sentOrHeld = (sent, held) => (env.messagingPaused ? held : sent);
