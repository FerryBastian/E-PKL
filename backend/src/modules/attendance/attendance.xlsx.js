import ExcelJS from 'exceljs';

// Rekap absensi satu periode cut-off sebagai Excel: kode per tanggal (sama dengan tampilan Rekap absensi), jumlah per
// jenis, lalu worktime, lost time, dan total dalam jam. Dipakai unduhan Monitoring siswa untuk akun instansi.
const CODES = {
  hadir: 'H', terlambat: 'T', pulang_awal: 'PA', sakit: 'S', izin: 'I', kegiatan_sekolah: 'K', cuti: 'C', alfa: 'A', kosong: '?', libur: '', belum: '', luar: '',
};
const COUNTED = [
  ['hadir', 'Hadir'], ['terlambat', 'Terlambat'], ['pulang_awal', 'Pulang awal'], ['izin', 'Izin'], ['sakit', 'Sakit'],
  ['kegiatan_sekolah', 'Kegiatan sekolah'], ['cuti', 'Cuti'], ['alfa', 'Alfa'],
];
const LEGEND = 'Kode: H hadir, T terlambat, PA pulang awal, I izin, S sakit, K kegiatan sekolah/kampus, C cuti, A alfa, ? tidak ada catatan. '
  + 'Kosong berarti hari Minggu, di luar periode PKL siswa, atau belum berjalan.';
const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const longDate = (value) => `${Number(value.slice(8))} ${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`;
const hours = (minutes) => Math.round((minutes / 60) * 10) / 10;

export async function recapWorkbook({ instansi, periode, dari, sampai, items }) {
  const dates = [];
  for (let d = new Date(`${dari}T00:00:00Z`); d.toISOString().slice(0, 10) <= sampai; d.setUTCDate(d.getUTCDate() + 1)) dates.push(d.toISOString().slice(0, 10));
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Rekap absensi');
  const [year, month] = periode.split('-').map(Number);
  sheet.addRow([`Rekap absensi PKL ${instansi}`]).font = { bold: true, size: 13 };
  sheet.addRow([`Periode ${MONTHS[month - 1]} ${year}: ${longDate(dari)} sampai ${longDate(sampai)}, ${items.length} siswa. Data dari DBIS saat diunduh.`]);
  sheet.addRow([]);
  const header = sheet.addRow([
    'No', 'Nama', 'Kode peserta', 'Divisi', ...dates.map((d) => `${d.slice(8)}/${d.slice(5, 7)}`),
    ...COUNTED.map(([, label]) => label), 'Worktime (jam)', 'Lost time (jam)', 'Total (jam)',
  ]);
  header.font = { bold: true };
  items.forEach((item, index) => {
    const statuses = dates.map((d) => item.days[d]);
    sheet.addRow([
      index + 1, item.nama, item.kodePeserta, [item.division?.name, item.workshop?.name].filter(Boolean).join(', '),
      ...statuses.map((status) => CODES[status] ?? ''),
      ...COUNTED.map(([status]) => statuses.filter((s) => s === status).length),
      hours(item.worktimeMenit), hours(item.lostTimeMenit), hours(item.totalMenit),
    ]);
  });
  sheet.addRow([]);
  sheet.addRow([LEGEND]);
  sheet.getColumn(1).width = 5;
  sheet.getColumn(2).width = 28;
  sheet.getColumn(3).width = 16;
  sheet.getColumn(4).width = 20;
  dates.forEach((_, i) => { sheet.getColumn(5 + i).width = 6; });
  for (let i = 0; i < COUNTED.length + 3; i += 1) sheet.getColumn(5 + dates.length + i).width = 12;
  sheet.views = [{ state: 'frozen', xSplit: 2, ySplit: 4 }];
  return Buffer.from(await book.xlsx.writeBuffer());
}
