import { api, apiList, apiStream, withQuery } from './client';

// Chat instansi dengan HRD. Instansi punya satu percakapan (/my/messages); HRD melihat semua instansi (/institution-messages).
// Instansi punya satu percakapan per perusahaan (docs/multi-perusahaan.md). Halaman Chat HRD memilih perusahaannya, dan
// permintaan percakapan instansi membawanya lewat X-Company.
let myCompany = null;
export const setMyChatCompany = (kode) => { myCompany = kode; };
const mine = (options = {}) => (myCompany ? { ...options, headers: { ...options.headers, 'X-Company': myCompany } } : options);
export const getMyChat = () => api('/my/messages', mine());
// Pesan berfile dikirim multipart; file ikut bersama pesannya, tidak diunggah terpisah lalu dirujuk lewat id.
const messageBody = (isi, file) => {
  if (!file) return { isi };
  const form = new FormData();
  form.append('isi', isi);
  form.append('file', file);
  return form;
};
export const sendMyMessage = (isi, file) => api('/my/messages', mine({ method: 'POST', body: messageBody(isi, file) }));
export const listThreads = (params) => apiList(withQuery('/institution-messages', params));
export const getThread = (id) => api(`/institution-messages/${id}`);
export const replyThread = (id, isi, file) => api(`/institution-messages/${id}/replies`, { method: 'POST', body: messageBody(isi, file) });
export const markThreadHandled = (id) => api(`/institution-messages/${id}/handled`, { method: 'POST' });
export const deleteChatMessage = (isStaff, id) => (isStaff ? api(`/institution-messages/messages/${id}`, { method: 'DELETE' }) : api(`/my/messages/${id}`, mine({ method: 'DELETE' })));
export const signalTyping = (isStaff, id, active) => (isStaff
  ? api(`/institution-messages/${id}/typing`, { method: 'POST', body: { active } })
  : api('/my/messages/typing', mine({ method: 'POST', body: { active } })));
export const getChatUnread = (isStaff) => api(isStaff ? '/institution-messages/unread' : '/my/messages/unread');
export const openChatStream = (isStaff, signal) => apiStream(isStaff ? '/institution-messages/stream' : '/my/messages/stream', signal);
