import { api, apiList, apiStream, withQuery } from './client';

// Chat instansi dengan HRD. Instansi punya satu percakapan (/my/messages); HRD melihat semua instansi (/institution-messages).
export const getMyChat = () => api('/my/messages');
// Pesan berfile dikirim multipart; file ikut bersama pesannya, tidak diunggah terpisah lalu dirujuk lewat id.
const messageBody = (isi, file) => {
  if (!file) return { isi };
  const form = new FormData();
  form.append('isi', isi);
  form.append('file', file);
  return form;
};
export const sendMyMessage = (isi, file) => api('/my/messages', { method: 'POST', body: messageBody(isi, file) });
export const listThreads = (params) => apiList(withQuery('/institution-messages', params));
export const getThread = (id) => api(`/institution-messages/${id}`);
export const replyThread = (id, isi, file) => api(`/institution-messages/${id}/replies`, { method: 'POST', body: messageBody(isi, file) });
export const markThreadHandled = (id) => api(`/institution-messages/${id}/handled`, { method: 'POST' });
export const deleteChatMessage = (isStaff, id) => api(isStaff ? `/institution-messages/messages/${id}` : `/my/messages/${id}`, { method: 'DELETE' });
export const signalTyping = (isStaff, id, active) => api(isStaff ? `/institution-messages/${id}/typing` : '/my/messages/typing', { method: 'POST', body: { active } });
export const getChatUnread = (isStaff) => api(isStaff ? '/institution-messages/unread' : '/my/messages/unread');
export const openChatStream = (isStaff, signal) => apiStream(isStaff ? '/institution-messages/stream' : '/my/messages/stream', signal);
