import { assertSchoolEditable } from '../../utils/shared-data.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { currentCompanyId } from '../../utils/company-context.js';
import * as settings from '../references/settings.service.js';
import * as repository from './schools.repository.js';

// Ambang "akan berakhir" mengikuti pengingat MOU terjauh (bawaan H-90).
const warningDays = async () => Math.max(...await settings.get('mou_reminder_days'));

// Ringkasan status MOU sekolah untuk daftar dan detail, dihitung dari tanggal, bukan hanya kolom status.
export function summarizeMou(mous, date, warnDays) {
  const rows = mous.map((m) => ({ ...m, tanggalMulai: toDateString(m.tanggalMulai), tanggalBerakhir: toDateString(m.tanggalBerakhir) }));
  const running = rows.find((m) => m.status === 'aktif' && m.tanggalMulai <= date && m.tanggalBerakhir >= date);
  if (running) {
    const state = running.tanggalBerakhir <= addDays(date, warnDays) ? 'akan_berakhir' : 'aktif';
    return { state, mouId: running.id, tanggalBerakhir: running.tanggalBerakhir };
  }
  const upcoming = rows.find((m) => m.status === 'aktif' && m.tanggalMulai > date);
  if (upcoming) return { state: 'belum_berlaku', mouId: upcoming.id, tanggalMulai: upcoming.tanggalMulai, tanggalBerakhir: upcoming.tanggalBerakhir };
  const ended = rows.find((m) => m.status === 'kedaluwarsa' || (m.status === 'aktif' && m.tanggalBerakhir < date));
  const draft = rows.find((m) => m.status === 'draft');
  // Draft unggahan instansi menunggu pemeriksaan HRD; draft buatan HRD masih dilengkapi.
  if (draft) return { state: draft.fromInstitution ? 'menunggu_validasi' : 'draft', mouId: draft.id, tanggalBerakhir: ended?.tanggalBerakhir ?? null };
  if (ended) return { state: 'kedaluwarsa', mouId: ended.id, tanggalBerakhir: ended.tanggalBerakhir };
  return { state: 'tidak_ada', mouId: null, tanggalBerakhir: null };
}

function mouFilter(mou, date, warnDays) {
  const runningWhere = { status: 'aktif', tanggalMulai: { lte: fromDateString(date) }, tanggalBerakhir: { gte: fromDateString(date) }, ...repository.mouOfCompany() };
  if (mou === 'aktif') return { mous: { some: runningWhere } };
  if (mou === 'akan_berakhir') {
    return { mous: { some: { ...runningWhere, tanggalBerakhir: { gte: fromDateString(date), lte: fromDateString(addDays(date, warnDays)) } } } };
  }
  if (mou === 'tidak_aktif') return { mous: { none: runningWhere } };
  return {};
}

const withSummary = (school, date, warnDays) => {
  const { mous, ...rest } = school;
  return { ...rest, mou: summarizeMou(mous, date, warnDays) };
};

export async function list(query) {
  const date = today();
  const warnDays = await warningDays();
  const where = { deletedAt: null, ...mouFilter(query.mou, date, warnDays) };
  if (query.type) where.type = query.type;
  if (query.peserta === 'berjalan') {
    where.participants = { some: { deletedAt: null, status: { in: ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'] }, ...(currentCompanyId() ? { companyId: currentCompanyId() } : {}) } };
  }
  if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
  const [items, total] = await repository.findMany(where, toPrismaPage(query));
  return { items: items.map((school) => withSummary(school, date, warnDays)), meta: pageMeta(query, total) };
}

export async function get(id) {
  const school = await repository.findDetail(id);
  if (!school) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
  return withSummary(school, today(), await warningDays());
}

export async function create(body, actor) {
  const school = await repository.create({ ...body, createdBy: actor.id });
  return get(school.id);
}

export async function update(id, body, actor) {
  if (!await repository.findActiveById(id)) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
  await assertSchoolEditable(id, actor);
  await repository.update(id, body);
  return get(id);
}

export async function remove(id, actor) {
  if (!await repository.findActiveById(id)) throw new AppError('Sekolah tidak ditemukan.', 404, 'NOT_FOUND');
  await assertSchoolEditable(id, actor);
  await repository.update(id, { deletedAt: new Date() });
}
