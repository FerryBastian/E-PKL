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

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const periodLabel = (periode) => `${MONTHS[Number(periode.slice(5)) - 1]} ${periode.slice(0, 4)}`;

// Satu sheet untuk satu periode cut-off.
function addRecapSheet(book, { instansi, periode, dari, sampai, items }, name) {
  const dates = [];
  for (let d = new Date(`${dari}T00:00:00Z`); d.toISOString().slice(0, 10) <= sampai; d.setUTCDate(d.getUTCDate() + 1)) dates.push(d.toISOString().slice(0, 10));
  const sheet = book.addWorksheet(name);
  sheet.addRow([`Rekap absensi PKL ${instansi}`]).font = { bold: true, size: 13 };
  sheet.addRow([`Periode ${periodLabel(periode)}: ${longDate(dari)} sampai ${longDate(sampai)}, ${items.length} siswa. Data dari DBIS saat diunduh.`]);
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
}

export async function recapWorkbook(recap) {
  const book = new ExcelJS.Workbook();
  addRecapSheet(book, recap, 'Rekap absensi');
  return Buffer.from(await book.xlsx.writeBuffer());
}

// Semua periode: sheet Ringkasan (jumlah per siswa dari seluruh periode), lalu satu sheet per periode, urut naik.
export async function recapAllWorkbook({ instansi, recaps }) {
  const book = new ExcelJS.Workbook();
  const summary = book.addWorksheet('Ringkasan');
  const first = recaps[0];
  const last = recaps.at(-1);
  const totals = new Map();
  for (const recap of recaps) {
    for (const item of recap.items) {
      const row = totals.get(item.kodePeserta) ?? {
        nama: item.nama, kodePeserta: item.kodePeserta, penempatan: [item.division?.name, item.workshop?.name].filter(Boolean).join(', '),
        counts: Object.fromEntries(COUNTED.map(([s]) => [s, 0])), worktime: 0, lostTime: 0, total: 0, periode: 0,
      };
      for (const status of Object.values(item.days)) if (status in row.counts) row.counts[status] += 1;
      row.worktime += item.worktimeMenit;
      row.lostTime += item.lostTimeMenit;
      row.total += item.totalMenit;
      row.periode += 1;
      totals.set(item.kodePeserta, row);
    }
  }
  const rows = [...totals.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  summary.addRow([`Rekap absensi PKL ${instansi}, semua periode`]).font = { bold: true, size: 13 };
  summary.addRow([`${periodLabel(first.periode)} sampai ${periodLabel(last.periode)} (${longDate(first.dari)} sampai ${longDate(last.sampai)}), ${recaps.length} periode, ${rows.length} siswa. Rincian harian ada di sheet setiap periode. Data dari DBIS saat diunduh.`]);
  summary.addRow([]);
  summary.addRow(['No', 'Nama', 'Kode peserta', 'Divisi', 'Jumlah periode', ...COUNTED.map(([, label]) => label), 'Worktime (jam)', 'Lost time (jam)', 'Total (jam)']).font = { bold: true };
  rows.forEach((r, i) => summary.addRow([
    i + 1, r.nama, r.kodePeserta, r.penempatan, r.periode, ...COUNTED.map(([s]) => r.counts[s]), hours(r.worktime), hours(r.lostTime), hours(r.total),
  ]));
  [5, 28, 16, 20, 10, ...COUNTED.map(() => 12), 12, 12, 12].forEach((w, i) => { summary.getColumn(i + 1).width = w; });
  summary.views = [{ state: 'frozen', xSplit: 2, ySplit: 4 }];
  for (const recap of recaps) addRecapSheet(book, { instansi, ...recap }, `${MONTHS_SHORT[Number(recap.periode.slice(5)) - 1]} ${recap.periode.slice(0, 4)}`);
  return Buffer.from(await book.xlsx.writeBuffer());
}
