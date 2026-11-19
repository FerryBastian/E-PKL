import { AppError } from '../../utils/app-error.js';
import { fromDateString, today } from '../../utils/dates.js';
import { pageMeta } from '../../utils/pagination.js';
import * as participants from '../participants/participants.repository.js';
import * as references from '../references/references.repository.js';
import * as requests from '../requests/requests.repository.js';
import { currentCompanyId, runWithCompany } from '../../utils/company-context.js';
import { prisma } from '../../config/prisma.js';
import * as companies from '../companies/companies.service.js';
import * as contacts from '../references/hrd-contact.js';

const openWhere = () => ({ status: 'dibuka', batasPendaftaran: { gte: fromDateString(today()) } });

const countFilled = (requestIds) => participants.countByRequests(requestIds);

// Hanya field aman untuk publik (instruksi bagian 4): tanpa nomor internal, PIC, alasan, atau catatan review.
// Perusahaan pemilik lowongan ikut dikirim (docs/multi-perusahaan.md), supaya portal dan tab Lowongan instansi bisa
// menandai dan mewarnainya.
const companyCard = (c) => c && { kode: c.kode, nama: c.nama, namaSingkat: c.namaSingkat, tema: c.tema };
async function companiesById() {
  return new Map((await companies.listActive()).map((c) => [c.id, companyCard(c)]));
}
const toPublic = (request, filled, byId) => ({
  id: request.id,
  company: byId.get(request.companyId) ?? null,
  division: { name: request.division.name },
  workshop: request.workshop ? { name: request.workshop.name } : null,
  majors: request.majors,
  jumlah: request.jumlah,
  sisa: Math.max(0, request.jumlah - (filled.get(request.id) ?? 0)),
  periodeMulai: request.periodeMulai,
  periodeSelesai: request.periodeSelesai,
  batasPendaftaran: request.batasPendaftaran,
  persyaratan: request.persyaratan,
  sasaran: request.sasaran,
  // Kompetensi keahlian sertifikat dari workshop atau divisi. Tugas dan kompetensi kebutuhan tidak lagi dikirim (2026-11-17).
  kompetensiKeahlian: request.workshop?.kompetensiKeahlian || request.division.kompetensiKeahlian || null,
});

export async function listQuotas(query) {
  const where = openWhere();
  if (query.divisionId) where.divisionId = query.divisionId;
  if (query.majorId) where.majors = { some: { majorId: query.majorId } };
  if (query.sasaran) where.sasaran = { in: [query.sasaran, 'semua'] };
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
  const byId = await companiesById();
  return { items: available.slice(start, start + query.limit).map((r) => toPublic(r, filled, byId)), meta: pageMeta(query, available.length) };
}

export async function getQuota(id) {
  const request = await requests.findById(id);
  const date = today();
  if (!request || request.status !== 'dibuka' || !request.batasPendaftaran || request.batasPendaftaran < date) {
    throw new AppError('Program PKL tidak ditemukan atau pendaftarannya sudah ditutup.', 404, 'NOT_FOUND');
  }
  const filled = await countFilled([id]);
  if ((filled.get(id) ?? 0) >= request.jumlah) throw new AppError('Kuota program PKL ini sudah terpenuhi.', 404, 'NOT_FOUND');
  return { ...toPublic(request, filled, await companiesById()), kontakHrd: await contacts.hrdContactOf(request.companyId) };
}

// Kaki halaman publik (satu beranda untuk semua perusahaan): kontak HRD setiap perusahaan dengan namanya.
export const hrdContacts = () => contacts.hrdContacts();

// Pilihan filter portal: hanya divisi dan jurusan yang sedang punya kuota dibuka. Nama divisi bisa sama di dua perusahaan,
// jadi divisi membawa nama lengkap perusahaannya (2026-11-19: portal publik tidak memakai nama singkat) dan kodenya untuk
// menyaring per perusahaan.
export async function quotaFilters() {
  const rows = await requests.findFilterRows(openWhere());
  const byId = await companiesById();
  const divisions = new Map();
  const majors = new Map();
  for (const row of rows) {
    const company = byId.get(row.companyId);
    divisions.set(row.division.id, { ...row.division, company: company?.nama ?? null, companyKode: company?.kode ?? null });
    for (const { major } of row.majors) majors.set(major.id, major);
  }
  const byName = (a, b) => a.name.localeCompare(b.name, 'id');
  return { divisions: [...divisions.values()].sort(byName), majors: [...majors.values()].sort(byName) };
}

// Divisi untuk beranda publik: deskripsi, kegiatan per workshop (satu per baris), jumlah kuota yang dibuka, dan
// perusahaannya (portal memuat divisi semua perusahaan). Tanpa PIC atau data internal lain.
export async function listDivisions() {
  const rows = await references.findPublicDivisions(openWhere());
  const byId = await companiesById();
  const lines = (text) => (text ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  return rows.map((d) => ({
    id: d.id,
    company: byId.get(d.companyId) ?? null,
    name: d.name,
    deskripsi: d.deskripsi,
    kuotaDibuka: d._count.requests,
    workshops: d.workshops.map((w) => ({ id: w.id, name: w.name, kegiatan: lines(w.kegiatan) })),
  }));
}

// Identitas perusahaan untuk portal publik: perusahaan di alamat portal (?perusahaan=), atau perusahaan pertama. Penanda
// tangan surat tidak ikut. Kunci lama (name, address, city, mapsUrl) dipertahankan untuk halaman yang sudah memakainya.
export async function companyProfile() {
  const id = currentCompanyId() ?? await companies.defaultCompanyId();
  const c = await prisma.company.findUnique({ where: { id } });
  return { kode: c.kode, namaSingkat: c.namaSingkat, tema: c.tema, name: c.nama, address: c.alamat, city: c.kota, mapsUrl: c.mapsUrl };
}

// Perusahaan pemakai portal: penyaring lowongan, kaki halaman publik (nama dan alamat), dan jumlah lowongan dibuka.
// `sasaran` (2026-11-19): pendaftar mandiri hanya melihat lowongan untuknya, jadi jumlah per perusahaan memakai saringan
// yang sama dengan daftarnya; tanpa itu tab menulis 13 sementara daftar 12.
export async function listCompanies({ sasaran } = {}) {
  const rows = await companies.listActive();
  return Promise.all(rows.map(async (c) => ({
    ...companyCard(c), kota: c.kota, alamat: c.alamat, mapsUrl: c.mapsUrl, tentang: c.tentang, fasilitasPkl: c.fasilitasPkl,
    lowonganDibuka: await runWithCompany(c.id, async () => (await listQuotas({ page: 1, limit: 1, sasaran })).meta.total),
  })));
}
