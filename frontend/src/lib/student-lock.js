// Mahasiswa hanya boleh punya satu lamaran yang sedang diproses (2026-11-11). `lamaranAktif` dari profil login berisi
// lamaran itu; selama ada, tombol Lamar di lowongan lain dikunci dengan kalimat ini.
export const pendingLockText = (pending) => `Anda masih punya lamaran yang sedang diproses: ${pending.penempatan}, ${pending.perusahaan} (${pending.noRegistrasi}). Program PKL lain bisa dilamar jika lamaran itu tidak diterima.`;

// Galat server yang berarti keadaan akun berubah (lamaran lain sudah diproses, magang sudah berjalan, atau pernah
// dikembalikan dari magang).
export const LOCK_ERRORS = ['APPLICATION_PENDING', 'INTERNSHIP_RUNNING', 'PARTICIPATION_RETURNED'];
