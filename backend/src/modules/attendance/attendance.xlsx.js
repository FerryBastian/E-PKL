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

// Satu sheet untuk satu perusahaan pada satu periode cut-off; rentang tanggalnya milik perusahaan itu (2026-11-16).
function addRecapSheet(book, { instansi, company, periode, dari, sampai, items }, name) {
  const dates = [];
  for (let d = new Date(`${dari}T00:00:00Z`); d.toISOString().slice(0, 10) <= sampai; d.setUTCDate(d.getUTCDate() + 1)) dates.push(d.toISOString().slice(0, 10));
  const sheet = book.addWorksheet(name);
  sheet.addRow([`Rekap absensi PKL ${instansi} di ${company.nama}`]).font = { bold: true, size: 13 };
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

// Satu periode: satu sheet per perusahaan yang punya siswa instansi ini pada periode itu.
export async function recapWorkbook({ instansi, recaps }) {
  const book = new ExcelJS.Workbook();
  for (const recap of recaps) addRecapSheet(book, { instansi, ...recap }, `Rekap ${recap.company.namaSingkat}`);
  return Buffer.from(await book.xlsx.writeBuffer());
}

// Semua periode: sheet Ringkasan (jumlah per siswa dari seluruh periode), lalu satu sheet per perusahaan per periode, urut
// naik. Rentang setiap perusahaan disebut terpisah karena tanggal cut-off-nya berbeda.
export async function recapAllWorkbook({ instansi, recaps }) {
  const book = new ExcelJS.Workbook();
  const summary = book.addWorksheet('Ringkasan');
  const byCompany = new Map();
  for (const recap of recaps) byCompany.set(recap.company.namaSingkat, [...(byCompany.get(recap.company.namaSingkat) ?? []), recap]);
  const spans = [...byCompany.entries()].map(([nama, list]) => `${nama} ${periodLabel(list[0].periode)} sampai ${periodLabel(list.at(-1).periode)} (${longDate(list[0].dari)} sampai ${longDate(list.at(-1).sampai)})`);
  const totals = new Map();
  for (const recap of recaps) {
    for (const item of recap.items) {
      const row = totals.get(item.kodePeserta) ?? {
        nama: item.nama, kodePeserta: item.kodePeserta, perusahaan: recap.company.namaSingkat, penempatan: [item.division?.name, item.workshop?.name].filter(Boolean).join(', '),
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
  summary.addRow([`${spans.join('; ')}, ${rows.length} siswa. Rincian harian ada di sheet setiap perusahaan dan periode. Data dari DBIS saat diunduh.`]);
  summary.addRow([]);
  summary.addRow(['No', 'Nama', 'Kode peserta', 'Perusahaan', 'Divisi', 'Jumlah periode', ...COUNTED.map(([, label]) => label), 'Worktime (jam)', 'Lost time (jam)', 'Total (jam)']).font = { bold: true };
  rows.forEach((r, i) => summary.addRow([
    i + 1, r.nama, r.kodePeserta, r.perusahaan, r.penempatan, r.periode, ...COUNTED.map(([s]) => r.counts[s]), hours(r.worktime), hours(r.lostTime), hours(r.total),
  ]));
  [5, 28, 16, 12, 20, 10, ...COUNTED.map(() => 12), 12, 12, 12].forEach((w, i) => { summary.getColumn(i + 1).width = w; });
  summary.views = [{ state: 'frozen', xSplit: 2, ySplit: 4 }];
  const ordered = [...byCompany.values()].flat();
  for (const recap of ordered) addRecapSheet(book, { instansi, ...recap }, `${recap.company.namaSingkat} ${MONTHS_SHORT[Number(recap.periode.slice(5)) - 1]} ${recap.periode.slice(0, 4)}`);
  return Buffer.from(await book.xlsx.writeBuffer());
}

// Uang saku satu periode yang sudah divalidasi (review klien butir 16), untuk diinput ke Tutup Buku DBIS. Nominal ditulis
// sampai sen tanpa pembulatan lain; nomor rekening sebagai teks supaya angka nol di depan tidak hilang.
const ALLOWANCE_COLUMNS = [
  ['No', 5], ['Kode peserta', 16], ['Nama', 28], ['Asal sekolah', 28], ['Divisi', 22], ['Bank', 18], ['No rekening', 20], ['Nama pemilik rekening', 26],
  ['Worktime (jam)', 12], ['Lost time (jam)', 12], ['Total worktime (jam)', 14], ['Worktime periode (jam)', 15], ['Uang saku (Rp)', 16],
  ['Pilihan di surat pernyataan', 24],
];
// Pilihan siswa di surat pernyataan hanya keterangan bagi HRD; nominal tetap dari worktime.
const PILIHAN = { true: 'Membutuhkan', false: 'Tidak membutuhkan' };
const rupiah = (value) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(value);
const dateTime = (value) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(value);

export async function allowanceWorkbook({ perusahaan, periode, dari, sampai, rows, validator, validatedAt }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Uang saku');
  const first = rows[0];
  sheet.addRow([`Uang saku PKL ${perusahaan} periode ${periodLabel(periode)}`.replace(/\s+/g, ' ')]).font = { bold: true, size: 13 };
  sheet.addRow([
    `Cut-off ${longDate(dari)} sampai ${longDate(sampai)}, ${rows.length} peserta.`
    + (first ? ` Worktime periode ${hours(first.worktimePeriodeMenit)} jam, uang saku maksimal Rp${rupiah(first.uangSakuMaksimal)}.` : '')
    + ` Divalidasi ${validator}, ${dateTime(validatedAt)} WIB.`,
  ]);
  sheet.addRow(['Uang saku = total worktime peserta ÷ worktime periode × uang saku maksimal. Total worktime = worktime terjadwal − lost time.']);
  sheet.addRow([]);
  sheet.addRow(ALLOWANCE_COLUMNS.map(([label]) => label)).font = { bold: true };
  rows.forEach((r, index) => {
    const row = sheet.addRow([
      index + 1, r.kodePeserta, r.nama, r.sekolah, r.penempatan, r.bankName, r.noRekening, r.namaPemilikRekening,
      hours(r.worktimeMenit), hours(r.lostTimeMenit), hours(r.totalMenit), hours(r.worktimePeriodeMenit), r.uangSaku,
      PILIHAN[r.butuhUangSaku] ?? 'Belum mengisi',
    ]);
    row.getCell(7).numFmt = '@';
  });
  const total = sheet.addRow(['Total', ...Array(ALLOWANCE_COLUMNS.length - 3).fill(null), Math.round(rows.reduce((s, r) => s + r.uangSaku * 100, 0)) / 100]);
  total.font = { bold: true };
  ALLOWANCE_COLUMNS.forEach(([, width], i) => { sheet.getColumn(i + 1).width = width; });
  sheet.getColumn(ALLOWANCE_COLUMNS.length - 1).numFmt = '#,##0.00';
  sheet.views = [{ state: 'frozen', xSplit: 3, ySplit: 5 }];
  return Buffer.from(await book.xlsx.writeBuffer());
}
