// Hitungan untuk kartu lowongan di halaman publik. Tanggal kuota berupa string "YYYY-MM-DD".
const DAY = 86400000;
const todayJakarta = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());

export const daysLeft = (date, today = todayJakarta()) => Math.round((new Date(`${date}T00:00:00Z`) - new Date(`${today}T00:00:00Z`)) / DAY);

// Tujuh hari terakhir ditandai sebagai segera ditutup.
export const closingSoon = (date, today) => daysLeft(date, today) <= 7;

export function dueLabel(date, today) {
  const n = daysLeft(date, today);
  if (n <= 0) return 'Ditutup hari ini';
  if (n === 1) return 'Ditutup besok';
  return `${n} hari lagi`;
}

export const placeLabel = (quota) => [quota.division.name, quota.workshop?.name].filter(Boolean).join(', ');

// Sisa hari sebagai angka besar dan label kecil di bawahnya (panel Segera ditutup dan kartu lowongan, 2026-11-15), dengan
// aturan yang sama seperti dueLabel.
export function dueParts(date, today) {
  const n = daysLeft(date, today);
  if (n <= 0) return { value: 'Hari ini', label: 'ditutup' };
  if (n === 1) return { value: 'Besok', label: 'ditutup' };
  return { value: n, label: 'hari lagi' };
}

// Pendaftar mandiri yang jurusannya tidak dibuka di program ini (audit 2026-11-19): tombol Lamar diganti alasannya,
// supaya penolakan tidak baru muncul setelah surat diunggah dan semua isian diisi. Null bila boleh melamar.
export function majorMismatch(quota, user) {
  if (user?.role !== 'mahasiswa' || !user.jurusanId || !quota?.majors?.length) return null;
  if (quota.majors.some((m) => m.id === user.jurusanId)) return null;
  return `Jurusan Anda tidak dibuka di program ini. Jurusan yang dibuka: ${quota.majors.map((m) => m.name).join(', ')}.`;
}
