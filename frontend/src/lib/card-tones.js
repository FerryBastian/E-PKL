// Warna kepala kartu menurut makna (warna.md bagian 3): warn = menunggu tindakan, info = sedang berjalan, bahaya = gagal,
// sukses = tuntas, netral = belum dimulai atau tidak ada yang perlu dilihat. Monitoring memakai `head` dan `text`;
// QueueCard (Beranda) sejak 2026-11-18 hanya memakai `text`, kepalanya selalu netral.
export const cardTones = {
  warn: { head: 'bg-warn-latar', text: 'text-warn' },
  info: { head: 'bg-info-latar', text: 'text-info' },
  bahaya: { head: 'bg-bahaya-latar', text: 'text-bahaya' },
  sukses: { head: 'bg-sukses-latar', text: 'text-sukses' },
  netral: { head: 'bg-permukaan-2', text: 'text-teks-lembut' },
};
