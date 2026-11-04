import { defineStore } from 'pinia';
import { ref } from 'vue';
import { apiBlob } from '../api/client';

// File yang sedang ditampilkan di FilePreviewDialog. Satu penampil dipakai seluruh aplikasi, jadi menekan file di halaman mana pun
// berperilaku sama. `load` mengembalikan Blob, supaya file di luar /files (mis. sertifikat lewat tautan status) ikut memakainya.
export const useFilePreviewStore = defineStore('file-preview', () => {
  const target = ref(null);

  const open = (next) => { target.value = next; };
  const openFile = (file) => open({ key: file.id, name: file.originalName, load: () => apiBlob(`/files/${file.id}`) });
  const close = () => { target.value = null; };
  // Lampiran chat yang dihapus pengirimnya tidak boleh tertinggal di layar penerima.
  function closeIf(key) {
    if (target.value?.key === key) close();
  }

  return { target, open, openFile, close, closeIf };
});
