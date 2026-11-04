import { defineStore } from 'pinia';
import { ref } from 'vue';

// Jumlah pengirim yang pesannya belum dibaca pihak akun ini: instansi bagi HRD, dan paling banyak satu (HRD) bagi instansi.
export const useChatInboxStore = defineStore('chat-inbox', () => {
  const count = ref(0);
  return { count };
});
