import { AppError } from '../../utils/app-error.js';
import { fromDateString, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import * as participants from '../participants/participants.repository.js';
import * as references from '../references/references.repository.js';
import * as settings from '../references/settings.service.js';
import * as requests from '../requests/requests.repository.js';

const openWhere = () => ({ status: 'dibuka', batasPendaftaran: { gte: fromDateString(today()) } });

const countFilled = (requestIds) => participants.countByRequests(requestIds);

// Hanya field aman untuk publik (instruksi bagian 4): tanpa nomor internal, PIC, alasan, atau catatan review.
const toPublic = (request, filled) => ({
  id: request.id,
  division: { name: request.division.name },
  workshop: request.workshop ? { name: request.workshop.name } : null,
  majors: request.majors,
  jumlah: request.jumlah,
  sisa: Math.max(0, request.jumlah - (filled.get(request.id) ?? 0)),
  periodeMulai: request.periodeMulai,
  periodeSelesai: request.periodeSelesai,
  batasPendaftaran: request.batasPendaftaran,
  persyaratan: request.persyaratan,
});

export async function listQuotas(query) {
  const where = openWhere();
  if (query.divisionId) where.divisionId = query.divisionId;
  if (query.majorId) where.majors = { some: { majorId: query.majorId } };
  if (query.search) {
    where.OR = [
      { division: { name: { contains: query.search, mode: 'insensitive' } } },
      { workshop: { name: { contains: query.search, mode: 'insensitive' } } },
      { majors: { some: { major: { name: { contains: query.search, mode: 'insensitive' } } } } },
    ];
  }
  // Lowongan yang kursinya sudah habis tidak tampil walau statusnya masih `dibuka` (mis. data diubah manual); normalnya
  // penerimaan peserta terakhir sudah mengubahnya menjadi `terpenuhi`. Lowongan dibuka hanya sedikit, jadi penyaringan
  // dan paginasi dilakukan setelah sisa kursi dihitung.
  const [rows] = await requests.findMany(where, { orderBy: [{ batasPendaftaran: 'asc' }, { id: 'asc' }] });
  const filled = await countFilled(rows.map((r) => r.id));
  const available = rows.filter((r) => (filled.get(r.id) ?? 0) < r.jumlah);
  const start = (query.page - 1) * query.limit;
  return { items: available.slice(start, start + query.limit).map((r) => toPublic(r, filled)), meta: pageMeta(query, available.length) };
}

export async function getQuota(id) {
  const request = await requests.findById(id);
  const date = today();
  if (!request || request.status !== 'dibuka' || !request.batasPendaftaran || request.batasPendaftaran < date) {
    throw new AppError('Kuota tidak ditemukan atau pendaftarannya sudah ditutup.', 404, 'NOT_FOUND');
  }
  const filled = await countFilled([id]);
  if ((filled.get(id) ?? 0) >= request.jumlah) throw new AppError('Kuota ini sudah terpenuhi.', 404, 'NOT_FOUND');
  return toPublic(request, filled);
}

// Pilihan filter portal: hanya divisi dan jurusan yang sedang punya kuota dibuka.
export async function quotaFilters() {
  const rows = await requests.findFilterRows(openWhere());
  const divisions = new Map();
  const majors = new Map();
  for (const row of rows) {
    divisions.set(row.division.id, row.division);
    for (const { major } of row.majors) majors.set(major.id, major);
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'id');
  return { divisions: [...divisions.values()].sort(byName), majors: [...majors.values()].sort(byName) };
}

// Divisi untuk beranda publik: deskripsi, kegiatan per workshop (satu per baris), dan jumlah kuota yang dibuka.
// Tanpa PIC atau data internal lain.
export async function listDivisions() {
  const rows = await references.findPublicDivisions(openWhere());
  const lines = (text) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  return rows.map((d) => ({
    id: d.id,
    name: d.name,
    deskripsi: d.deskripsi,
    kuotaDibuka: d._count.requests,
    workshops: d.workshops.map((w) => ({ id: w.id, name: w.name, kegiatan: lines(w.kegiatan) })),
  }));
}

// Identitas perusahaan untuk portal publik; penanda tangan surat tidak ikut.
export async function companyProfile() {
  const { name, address, city, mapsUrl = null } = await settings.get('company_profile');
  return { name, address, city, mapsUrl };
}
