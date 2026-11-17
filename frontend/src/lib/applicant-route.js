// Detail pelamar dibuka di atas menunya (2026-11-17): pelamar yang mendaftar sendiri di Pendaftaran mandiri, pelamar dari
// instansi di Pendaftaran instansi. Tanpa keterangan asal (mis. Audit log), detail dibuka di Pendaftaran instansi.
export const applicantRoute = (id, source) => ({ name: source === 'siswa' ? 'seleksi-mandiri-detail' : 'seleksi-detail', params: { id } });
// Asal pelamar dalam satu frasa untuk baris ringkas (mis. antrean Beranda).
export const applicantOrigin = (a) => (a.application.source === 'siswa' ? `Mendaftar sendiri, ${a.application.school.name}` : a.application.school.name);
