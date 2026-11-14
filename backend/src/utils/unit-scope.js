// Satuan kerja akun Divisi (keputusan pengguna 2026-11-14): PIC yang terikat workshop hanya melihat dan mengurus workshop
// serta divisinya sendiri; PIC tanpa workshop mengurus seluruh divisinya. HRD dan admin tidak dibatasi (modul yang
// memakai ini hanya memanggilnya untuk akun Divisi).

// Filter untuk model yang punya kolom divisionId dan workshopId (peserta, kebutuhan PKL). -1 menjaga akun Divisi yang
// belum punya divisi tidak melihat apa pun.
export const unitWhere = (user) => ({ divisionId: user.divisionId ?? -1, ...(user.workshopId ? { workshopId: user.workshopId } : {}) });

// Pemeriksaan satu rekaman: apakah (divisi, workshop) berada di satuan kerja akun. PIC workshop tidak menjangkau rekaman
// tanpa workshop (kebutuhan "Semua workshop", peserta tanpa penempatan workshop), itu urusan PIC tingkat divisi dan HRD.
export const inUnit = (user, divisionId, workshopId) => (
  user.divisionId != null && divisionId === user.divisionId && (!user.workshopId || (workshopId ?? null) === user.workshopId)
);

// Nama penempatan untuk pesan: "Divisi X, workshop Y", atau "Divisi X" bila tanpa workshop.
export const unitName = (divisionName, workshopName) => (workshopName ? `Divisi ${divisionName}, workshop ${workshopName}` : `Divisi ${divisionName}`);

// PIC aktif yang menerima pemberitahuan untuk satuan (divisi, workshop): PIC yang terikat workshop itu dan PIC tingkat
// divisi. Satuan tanpa workshop hanya dijangkau PIC tingkat divisi.
export const unitPicsWhere = (divisionId, workshopId) => ({
  role: 'divisi', isActive: true, divisionId, OR: [{ workshopId: null }, ...(workshopId ? [{ workshopId }] : [])],
});
