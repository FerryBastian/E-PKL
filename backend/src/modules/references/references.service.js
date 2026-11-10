import { Prisma } from '@prisma/client';
import { AppError } from '../../utils/app-error.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import * as repository from './references.repository.js';

// Kolom JSON yang dikosongkan disimpan sebagai NULL di database (memakai daftar di atasnya).
const withJsonNull = (data) => ('aspekPenilaian' in data && data.aspekPenilaian === null ? { ...data, aspekPenilaian: Prisma.DbNull } : data);

const notFound = (label) => new AppError(`${label} tidak ditemukan.`, 404, 'NOT_FOUND');
const duplicate = (message) => new AppError(message, 409, 'CONFLICT', [{ field: 'name', message }]);
const canSeeInactive = (user) => user.role === 'admin' || user.role === 'hrd';

// Data referensi tidak pernah dihapus; yang nonaktif hanya terlihat oleh admin dan HRD.
function baseWhere(query, user) {
  const where = {};
  if (!(query.includeInactive && canSeeInactive(user))) where.isActive = true;
  if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
  return where;
}

export async function listDivisions(query, user) {
  const includeInactive = Boolean(query.includeInactive && canSeeInactive(user));
  const [items, total] = await repository.findDivisions(baseWhere(query, user), toPrismaPage(query), includeInactive);
  return { items, meta: pageMeta(query, total) };
}

export async function createDivision({ name, deskripsi = null }, user) {
  if (await repository.findDivisionByName(name)) throw duplicate('Nama divisi sudah dipakai.');
  return repository.createDivision({ name, deskripsi, createdBy: user.id });
}

export async function updateDivision(id, data) {
  const current = await repository.findDivisionById(id);
  if (!current) throw notFound('Divisi');
  if (data.name && data.name.toLowerCase() !== current.name.toLowerCase()) {
    const other = await repository.findDivisionByName(data.name);
    if (other && other.id !== id) throw duplicate('Nama divisi sudah dipakai.');
  }
  return repository.updateDivision(id, withJsonNull(data));
}

export async function listWorkshops(query, user) {
  const where = baseWhere(query, user);
  if (query.divisionId) where.divisionId = query.divisionId;
  const [items, total] = await repository.findWorkshops(where, toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function createWorkshop({ divisionId, name, kegiatan = null }, user) {
  const division = await repository.findDivisionById(divisionId);
  if (!division || !division.isActive) {
    throw new AppError('Divisi tidak ditemukan atau sudah nonaktif.', 400, 'INVALID_REFERENCE', [{ field: 'divisionId', message: 'Pilih divisi yang aktif.' }]);
  }
  if (await repository.findWorkshopByName(divisionId, name)) throw duplicate('Nama workshop sudah dipakai di divisi ini.');
  return repository.createWorkshop({ divisionId, name, kegiatan, createdBy: user.id });
}

export async function updateWorkshop(id, data) {
  const current = await repository.findWorkshopById(id);
  if (!current) throw notFound('Workshop');
  if (data.name) {
    const other = await repository.findWorkshopByName(current.divisionId, data.name);
    if (other && other.id !== id) throw duplicate('Nama workshop sudah dipakai di divisi ini.');
  }
  return repository.updateWorkshop(id, withJsonNull(data));
}

export async function listMajors(query, user) {
  const [items, total] = await repository.findMajors(baseWhere(query, user), toPrismaPage(query));
  return { items, meta: pageMeta(query, total) };
}

export async function createMajor({ name }, user) {
  if (await repository.findMajorByName(name)) throw duplicate('Nama jurusan sudah dipakai.');
  return repository.createMajor({ name, createdBy: user.id });
}

export async function updateMajor(id, data) {
  const current = await repository.findMajorById(id);
  if (!current) throw notFound('Jurusan');
  if (data.name) {
    const other = await repository.findMajorByName(data.name);
    if (other && other.id !== id) throw duplicate('Nama jurusan sudah dipakai.');
  }
  return repository.updateMajor(id, data);
}
