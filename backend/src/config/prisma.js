import { PrismaClient } from '@prisma/client';
import { currentCompanyId, includesShared } from '../utils/company-context.js';

// Pemisahan data per perusahaan (docs/multi-perusahaan.md). Selama ada perusahaan aktif, setiap baca, ubah, dan hapus pada
// tabel milik perusahaan otomatis disaring dengan perusahaan itu, dan data baru otomatis diberi perusahaannya. Tabel turunan
// disaring lewat induknya. Tanpa perusahaan aktif (akun instansi, halaman publik, job harian) tidak ada penyaringan;
// pemanggil yang membuat data wajib memberi companyId sendiri atau berjalan di dalam runWithCompany.
const base = new PrismaClient();

const DIRECT = ['division', 'placementRequest', 'application', 'participant', 'letter', 'mou', 'mouProposal', 'messageThread', 'orientationSession', 'worktimeValidation'];
const VIA = {
  workshop: (id) => ({ division: { companyId: id } }),
  placementRequestMajor: (id) => ({ request: { companyId: id } }),
  applicationStudent: (id) => ({ application: { companyId: id } }),
  interview: (id) => ({ applicant: { application: { companyId: id } } }),
  participantDocument: (id) => ({ participant: { companyId: id } }),
  participantEvaluation: (id) => ({ participant: { companyId: id } }),
  nurturing: (id) => ({ participant: { companyId: id } }),
  extensionRequest: (id) => ({ participant: { companyId: id } }),
  placementChange: (id) => ({ participant: { companyId: id } }),
  placementAnomaly: (id) => ({ participant: { companyId: id } }),
  orientationAttendee: (id) => ({ session: { companyId: id } }),
  letterDelivery: (id) => ({ letter: { companyId: id } }),
  message: (id) => ({ thread: { companyId: id } }),
  mouProposalLog: (id) => ({ proposal: { companyId: id } }),
};
// Catatan yang bisa tanpa perusahaan: diisi perusahaan aktif saat dibuat; superadmin juga melihat yang kosong.
const OPTIONAL = ['notificationOutbox', 'auditLog', 'dbisSyncLog'];
const READ_WRITE = ['findUnique', 'findUniqueOrThrow', 'findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy', 'update', 'updateMany', 'delete', 'deleteMany', 'upsert'];

// Kunci unik tetap di tingkat atas `where` (findUnique, update, delete); filter perusahaan ditambahkan lewat AND.
const withFilter = (where, filter) => ({ ...(where ?? {}), AND: [...[].concat(where?.AND ?? []), filter] });
// Prisma menolak campuran kolom kunci mentah (divisionId) dan relasi lewat connect (division: { connect }). Data yang memakai
// kunci mentah, atau tidak memakai connect sama sekali, mendapat companyId; yang memakai connect mendapat company.connect.
const usesConnect = (value) => value && typeof value === 'object' && ('connect' in value || 'connectOrCreate' in value);
function withCompany(data, id) {
  if (!data || 'companyId' in data || 'company' in data) return data;
  const rawKeys = Object.entries(data).some(([key, value]) => /Id$/.test(key) && (typeof value !== 'object' || value === null));
  const connects = Object.values(data).some(usesConnect);
  return connects && !rawKeys ? { ...data, company: { connect: { id } } } : { ...data, companyId: id };
}

// Khusus test: data yang dibuat langsung oleh test tanpa perusahaan aktif menjadi milik DTECH, supaya test lama tetap
// ringkas. Kode aplikasi tidak bergantung pada ini; alur tanpa perusahaan aktif diuji dengan BMI di tests/companies.test.js.
let testCompanyId;
async function companyForCreate() {
  const id = currentCompanyId();
  if (id || process.env.NODE_ENV !== 'test') return id;
  testCompanyId ??= (await base.company.findUnique({ where: { kode: 'dtech' }, select: { id: true } }))?.id;
  return testCompanyId ?? null;
}

function scope(model, filterFor) {
  const hooks = {};
  for (const operation of READ_WRITE) {
    hooks[operation] = ({ args, query }) => {
      const id = currentCompanyId();
      if (!id) return query(args);
      const next = { ...args, where: withFilter(args.where, filterFor(id)) };
      if (operation === 'upsert' && DIRECT.includes(model)) next.create = withCompany(args.create, id);
      return query(next);
    };
  }
  if (DIRECT.includes(model)) {
    hooks.create = async ({ args, query }) => {
      const id = await companyForCreate();
      return query(id ? { ...args, data: withCompany(args.data, id) } : args);
    };
    hooks.createMany = async ({ args, query }) => {
      const id = await companyForCreate();
      return query(id ? { ...args, data: [].concat(args.data).map((row) => withCompany(row, id)) } : args);
    };
  }
  return hooks;
}

function optionalScope() {
  const hooks = {};
  for (const operation of READ_WRITE) {
    hooks[operation] = ({ args, query }) => {
      const id = currentCompanyId();
      if (!id) return query(args);
      const filter = includesShared() ? { OR: [{ companyId: id }, { companyId: null }] } : { companyId: id };
      return query({ ...args, where: withFilter(args.where, filter) });
    };
  }
  hooks.create = ({ args, query }) => {
    const id = currentCompanyId();
    return query(id && !('companyId' in (args.data ?? {})) ? { ...args, data: { ...args.data, companyId: id } } : args);
  };
  return hooks;
}

const queryHooks = {};
for (const model of OPTIONAL) queryHooks[model] = optionalScope();
for (const model of DIRECT) queryHooks[model] = scope(model, (id) => ({ companyId: id }));
for (const [model, filterFor] of Object.entries(VIA)) queryHooks[model] = scope(model, filterFor);

export const prisma = base.$extends({ query: queryHooks });
