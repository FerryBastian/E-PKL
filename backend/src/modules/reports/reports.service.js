import ExcelJS from 'exceljs';
import { toCsv } from '../../utils/csv.js';
import { getCutoffRange } from '../../utils/cutoff.js';
import { pageMeta } from '../../utils/pagination.js';
import * as participants from '../participants/participants.repository.js';
import * as settings from '../references/settings.service.js';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const STATUS_LABELS = {
  menunggu_data: 'Menunggu Data', data_lengkap: 'Data Lengkap', siap_mulai: 'Siap Mulai', aktif: 'Aktif', selesai: 'Selesai',
  mengundurkan_diri: 'Mengundurkan Diri', dikembalikan: 'Dikembalikan',
};
const COLUMNS = [
  { key: 'kodePeserta', header: 'Kode peserta', width: 16 },
  { key: 'nama', header: 'Nama', width: 28 },
  { key: 'sekolah', header: 'Asal sekolah', width: 30 },
  { key: 'jurusan', header: 'Jurusan', width: 22 },
  { key: 'tanggalMasuk', header: 'Tanggal masuk', width: 14 },
  { key: 'tanggalSelesai', header: 'Tanggal selesai', width: 14 },
  { key: 'divisi', header: 'Divisi', width: 20 },
  { key: 'workshop', header: 'Workshop', width: 20 },
  { key: 'status', header: 'Status', width: 16 },
];

function filters(query, user) {
  const where = {};
  if (user.role === 'divisi') where.divisionId = user.divisionId;
  else if (query.divisionId) where.divisionId = query.divisionId;
  for (const key of ['schoolId', 'workshopId', 'majorId', 'status']) if (query[key]) where[key] = query[key];
  if (query.search) where.OR = [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }];
  return where;
}

const flatten = (p) => ({
  kodePeserta: p.kodePeserta, nama: p.nama, sekolah: p.school.name, jurusan: p.major?.name ?? '', tanggalMasuk: p.tanggalMasuk, tanggalSelesai: p.tanggalSelesai,
  divisi: p.division.name, workshop: p.workshop?.name ?? '', status: STATUS_LABELS[p.status],
});

async function build(range, query, user, title) {
  const where = filters(query, user);
  const orderBy = [{ tanggalMasuk: 'asc' }, { nama: 'asc' }];
  if (query.format === 'json') {
    const [items, total] = await participants.findOverlapping({ ...range, where }, { skip: (query.page - 1) * query.limit, take: query.limit, orderBy });
    return { items, meta: { ...pageMeta(query, total), ...range, judul: title } };
  }
  const [rows] = await participants.findOverlapping({ ...range, where }, { orderBy });
  return { rows: rows.map(flatten), ...range, judul: title };
}

export function pklBerjalan(query, user) {
  return build({ start: `${query.year}-01-01`, end: `${query.year}-12-31` }, query, user, `Data PKL Berjalan ${query.year}`);
}

export async function pklKunci(query, user) {
  const [year, month] = query.period.split('-').map(Number);
  const range = getCutoffRange(year, month, await settings.get('cutoff_start_day'), await settings.get('cutoff_end_day'));
  return build(range, query, user, `Data PKL Kunci periode ${MONTHS[month - 1]} ${year}`);
}

export function toCsvFile({ rows }) {
  return toCsv(COLUMNS.map((c) => c.key), rows).replace(/^[^\r\n]*/, COLUMNS.map((c) => c.header).join(','));
}

export async function toXlsxFile({ rows, judul, start, end }) {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('Data PKL');
  sheet.addRow([judul]).font = { bold: true, size: 13 };
  sheet.addRow([`Rentang ${start} sampai ${end}, ${rows.length} peserta`]);
  sheet.addRow([]);
  const header = sheet.addRow(COLUMNS.map((c) => c.header));
  header.font = { bold: true };
  COLUMNS.forEach((c, i) => { sheet.getColumn(i + 1).width = c.width; });
  // Teks yang diawali karakter rumus disimpan sebagai teks biasa oleh exceljs; tanggal tetap string ISO agar tidak bergeser zona.
  for (const row of rows) sheet.addRow(COLUMNS.map((c) => row[c.key]));
  sheet.views = [{ state: 'frozen', ySplit: 4 }];
  return Buffer.from(await book.xlsx.writeBuffer());
}
