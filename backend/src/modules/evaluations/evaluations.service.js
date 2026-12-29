import { readFile } from 'node:fs/promises';
import { Prisma } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/app-error.js';
import { addDays, fromDateString, toDateString, today } from '../../utils/dates.js';
import { pageMeta, toPrismaPage } from '../../utils/pagination.js';
import { gradeOf, predicateOf } from '../../utils/predicate.js';
import { cleanSignaturePng } from '../../utils/signature-image.js';
import { generateToken, hashToken } from '../../utils/tokens.js';
import { inUnit, unitPicsWhere, unitWhere } from '../../utils/unit-scope.js';
import * as audit from '../audit/audit.service.js';
import * as authRepository from '../auth/auth.repository.js';
import { status as dbisStatus } from '../dbis/dbis.service.js';
import * as files from '../files/files.service.js';
import * as inbox from '../notifications/inbox.service.js';
import * as notifications from '../notifications/notifications.service.js';
import * as reminders from '../notifications/reminders.repository.js';
import * as settings from '../references/settings.service.js';
import * as companies from '../companies/companies.service.js';
import { renderCertificatePdf } from './certificate.pdf.js';
import { certificateSigner } from './certificate-signer.js';
import { evaluatorFilter, rolledEvaluators, withEvaluator } from './evaluator.js';

// Penilaian akhir dan sertifikat (workflow bagian 11): Divisi mengisi nilai, HRD memverifikasi atau meminta
// perbaikan, lalu sertifikat terbit dan peserta diberi tahu. Peserta masuk daftar penilaian sejak H-n tanggal selesai
// (pengaturan reminder_days_before_end, bawaan 30 hari).
const longDate = (value) => new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`));
const invalid = (details) => new AppError('Periksa kembali isian Anda.', 400, 'VALIDATION_ERROR', details);
const notFound = () => new AppError('Peserta tidak ditemukan.', 404, 'NOT_FOUND');

const select = {
  id: true, kodePeserta: true, nama: true, nisnNim: true, email: true, status: true, tanggalMasuk: true, tanggalSelesai: true, divisionId: true, workshopId: true, applicationStudentId: true,
  school: { select: { id: true, name: true } },
  division: { select: { id: true, name: true, aspekPenilaian: true, aspekKepribadian: true, kompetensiKeahlian: true } },
  workshop: { select: { id: true, name: true, aspekPenilaian: true, aspekKepribadian: true, kompetensiKeahlian: true } },
  evaluation: {
    include: {
      evaluator: { select: { id: true, name: true } }, verifier: { select: { id: true, name: true } }, corrector: { select: { id: true, name: true } },
      certificateFile: { select: { id: true, originalName: true } },
    },
  },
};
// `predicates` dari pengaturan evaluation_predicates; predikat hanya ada bila nilai sudah diisi.
const toItem = (row, predicates = []) => ({
  ...row,
  tanggalMasuk: toDateString(row.tanggalMasuk),
  tanggalSelesai: toDateString(row.tanggalSelesai),
  statusPenilaian: row.evaluation?.status ?? 'belum_dinilai',
  predikat: row.evaluation ? predicateOf(row.evaluation.nilaiAkhir, predicates) : null,
});

// "Kompetensi keahlian" di daftar nilai sertifikat: milik workshop, lalu milik divisi, lalu nama divisi.
const skillOf = ({ division, workshop }) => workshop?.kompetensiKeahlian || division?.kompetensiKeahlian || division?.name || null;

// Nilai akhir: rata-rata dari rata-rata kompetensi dan rata-rata kepribadian (dua tabel daftar nilai sertifikat). Nilai
// lama tanpa kelompok dianggap kompetensi semua.
const mean = (list) => list.reduce((sum, a) => sum + a.nilai, 0) / list.length;
export function finalScore(aspek) {
  const groups = ['kompetensi', 'kepribadian'].map((k) => aspek.filter((a) => (a.kelompok ?? 'kompetensi') === k)).filter((g) => g.length);
  return Math.round(groups.reduce((sum, g) => sum + mean(g), 0) / groups.length);
}

// Aspek penilaian peserta (review klien butir 11): milik workshop-nya bila diatur, lalu milik divisinya, lalu daftar umum.
const ownList = (value) => (Array.isArray(value) && value.length ? value : null);
export async function aspectsFor({ division, workshop }, db = prisma) {
  if (ownList(workshop?.aspekPenilaian)) return { list: workshop.aspekPenilaian, sumber: 'workshop' };
  if (ownList(division?.aspekPenilaian)) return { list: division.aspekPenilaian, sumber: 'divisi' };
  return { list: await settings.get('evaluation_aspects', db), sumber: 'umum' };
}
// Unsur kepribadian dengan urutan yang sama: workshop, divisi, lalu daftar umum (daftar klien 2026-11-16 memakai unsur
// lain untuk beberapa divisi).
export async function personalityFor({ division, workshop }, db = prisma) {
  return ownList(workshop?.aspekKepribadian) ?? ownList(division?.aspekKepribadian) ?? settings.get('evaluation_personality', db);
}

// Pengaturan kompetensi penilaian. Divisi hanya melihat dan mengubah divisinya sendiri (permintaan pengguna 2026-11-10,
// sebelumnya hanya HRD); HRD dan admin semua divisi aktif. Setiap perubahan tercatat di audit log.
const aspectSelect = {
  id: true, name: true, aspekPenilaian: true, aspekKepribadian: true, kompetensiKeahlian: true,
  workshops: { where: { isActive: true }, select: { id: true, name: true, aspekPenilaian: true, aspekKepribadian: true, kompetensiKeahlian: true }, orderBy: { name: 'asc' } },
};
const asList = (value) => (Array.isArray(value) ? value : []);
const presentAspects = ({ workshops, ...dv }) => ({
  ...dv,
  aspekPenilaian: asList(dv.aspekPenilaian),
  aspekKepribadian: asList(dv.aspekKepribadian),
  workshops: workshops.map((w) => ({ ...w, aspekPenilaian: asList(w.aspekPenilaian), aspekKepribadian: asList(w.aspekKepribadian) })),
});
// Berbentuk AND supaya tidak menimpa `id` divisi yang diminta.
const divisionScope = (user) => (user.role === 'divisi' ? { AND: [{ id: user.divisionId ?? -1 }] } : {});

// PIC yang terikat workshop (keputusan pengguna 2026-11-14) hanya mengatur kompetensi workshopnya: workshop lain di
// divisinya tidak tampil, dan kompetensi tingkat divisi, yang dipakai bersama semua workshop, tidak bisa diubahnya.
const pinnedWorkshop = (user) => (user.role === 'divisi' ? user.workshopId ?? null : null);
const limitToWorkshop = (division, user) => {
  const pinned = pinnedWorkshop(user);
  return pinned ? { ...division, workshops: division.workshops.filter((w) => w.id === pinned) } : division;
};

export async function aspectSettings(user) {
  const divisions = await prisma.division.findMany({ where: { isActive: true, ...divisionScope(user) }, select: aspectSelect, orderBy: { name: 'asc' } });
  return {
    divisions: divisions.map((dv) => limitToWorkshop(presentAspects(dv), user)),
    umum: await settings.get('evaluation_aspects'),
    kepribadian: await settings.get('evaluation_personality'),
  };
}

export async function saveAspects(divisionId, body, user) {
  const current = await prisma.division.findFirst({ where: { id: divisionId, isActive: true, ...divisionScope(user) }, select: aspectSelect });
  if (!current) throw new AppError('Divisi tidak ditemukan.', 404, 'NOT_FOUND');
  const pinned = pinnedWorkshop(user);
  const own = new Map(current.workshops.map((w) => [w.id, w]));
  const stranger = body.workshops.findIndex((w) => !own.has(w.id) || (pinned && w.id !== pinned));
  if (stranger >= 0) throw invalid([{ field: `workshops.${stranger}.id`, message: pinned ? 'Workshop ini bukan workshop Anda.' : 'Workshop ini bukan milik divisi tersebut.' }]);
  const stored = (list) => (list.length ? list : Prisma.DbNull);
  await prisma.$transaction(async (tx) => {
    // PIC workshop tidak menyentuh kompetensi tingkat divisi; isian divisi dari klien diabaikan.
    // Unsur kepribadian hanya diubah bila dikirim, supaya klien lama tidak menghapusnya.
    const personality = (list) => (list === undefined ? {} : { aspekKepribadian: stored(list) });
    if (!pinned) {
      await tx.division.update({
        where: { id: divisionId }, data: { aspekPenilaian: stored(body.aspekPenilaian), ...personality(body.aspekKepribadian), kompetensiKeahlian: body.kompetensiKeahlian },
      });
    }
    for (const w of body.workshops) {
      await tx.workshop.update({ where: { id: w.id }, data: { aspekPenilaian: stored(w.aspekPenilaian), ...personality(w.aspekKepribadian), kompetensiKeahlian: w.kompetensiKeahlian } });
    }
    const snapshot = (dv, workshops) => ({
      ...(pinned ? {} : { aspekPenilaian: asList(dv.aspekPenilaian), aspekKepribadian: asList(dv.aspekKepribadian), kompetensiKeahlian: dv.kompetensiKeahlian ?? null }),
      workshops: workshops.map((w) => ({ id: w.id, aspekPenilaian: asList(w.aspekPenilaian), aspekKepribadian: asList(w.aspekKepribadian), kompetensiKeahlian: w.kompetensiKeahlian ?? null })),
    });
    await audit.log(tx, {
      entity: 'divisions', entityId: divisionId, action: 'aspek_penilaian',
      oldValue: snapshot(current, body.workshops.map((w) => own.get(w.id))), newValue: snapshot(
        { ...body, aspekKepribadian: body.aspekKepribadian ?? current.aspekKepribadian },
        body.workshops.map((w) => ({ ...w, aspekKepribadian: w.aspekKepribadian ?? own.get(w.id).aspekKepribadian })),
      ), userId: user.id,
    });
  });
  return limitToWorkshop(presentAspects(await prisma.division.findFirst({ where: { id: divisionId }, select: aspectSelect })), user);
}

async function window(date = today()) {
  const days = await settings.get('reminder_days_before_end');
  return { deadline: addDays(date, days), days };
}
// Peserta yang sudah boleh dinilai: Aktif dengan tanggal selesai dalam rentang pengingat, atau sudah Selesai.
const eligibleWhere = (deadline) => ({ deletedAt: null, status: { in: ['aktif', 'selesai'] }, tanggalSelesai: { lte: fromDateString(deadline) } });
// Divisi hanya menerima data kerja (instruksi bagian 12 butir 5): email dan NISN/NIM tetap dipakai di dalam, misalnya
// untuk email sertifikat, tetapi tidak dikirim ke Divisi (audit keamanan 2026-11-13).
const forViewer = (item, user) => {
  if (user.role !== 'divisi') return item;
  const rest = { ...item };
  delete rest.email;
  delete rest.nisnNim;
  return rest;
};
const stateWhere = (state) => (state === 'belum_dinilai' ? { evaluation: { is: null } } : { evaluation: { is: { status: state } } });

// Akun Divisi dan saringan divisi HRD mengikuti satuan penilai (evaluator.js): peserta yang pernah dirolling masuk ke
// divisi yang paling lama ia ikuti, bukan ke penempatan terakhirnya.
async function baseWhere(query, user) {
  const { deadline } = await window();
  const base = eligibleWhere(deadline);
  const and = [];
  if (query.search) and.push({ OR: [{ nama: { contains: query.search, mode: 'insensitive' } }, { kodePeserta: { contains: query.search, mode: 'insensitive' } }] });
  if (user.role === 'divisi' || query.divisionId) {
    const rolled = await rolledEvaluators(base);
    and.push(user.role === 'divisi'
      ? evaluatorFilter(rolled, unitWhere(user), (unit) => inUnit(user, unit.divisionId, unit.workshopId))
      : evaluatorFilter(rolled, { divisionId: query.divisionId }, (unit) => unit.divisionId === query.divisionId));
  }
  return and.length ? { ...base, AND: and } : base;
}

export async function list(query, user) {
  const base = await baseWhere(query, user);
  const { days } = await window();
  const where = query.status ? { ...base, ...stateWhere(query.status) } : base;
  const states = ['belum_dinilai', 'menunggu_verifikasi', 'perlu_perbaikan', 'siap_diunduh'];
  const [rows, total, ...counts] = await prisma.$transaction([
    prisma.participant.findMany({ where, ...toPrismaPage(query), select }),
    prisma.participant.count({ where }),
    ...states.map((state) => prisma.participant.count({ where: { ...base, ...stateWhere(state) } })),
  ]);
  const predicates = await settings.get('evaluation_predicates');
  return { items: (await withEvaluator(rows)).map((row) => forViewer(toItem(row, predicates), user)), meta: { ...pageMeta(query, total), hariSebelumSelesai: days, statusCounts: Object.fromEntries(states.map((s, i) => [s, counts[i]])) } };
}

// Penilaian per divisi untuk HRD: kepala kelompok menunjukkan yang menunggu verifikasi HRD dan yang terlambat dinilai
// Divisi (PKL sudah selesai, nilai belum ada). Divisi dengan pekerjaan HRD terbanyak di atas, lalu yang paling banyak
// tertunggak di Divisi. Jumlah per status mengabaikan filter status supaya kepala selalu menunjukkan seluruh divisi.
export async function groups(query, user) {
  const base = await baseWhere(query, user);
  const rows = await withEvaluator(await prisma.participant.findMany({
    where: base,
    select: {
      id: true, divisionId: true, workshopId: true, tanggalSelesai: true, division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
      evaluation: { select: { status: true } },
    },
  }));
  const now = today();
  const byDivision = new Map();
  const counts = {};
  for (const row of rows) {
    const state = row.evaluation?.status ?? 'belum_dinilai';
    const group = byDivision.get(row.divisionId) ?? { division: { id: row.division.id, name: row.division.name }, total: 0, statusCounts: {}, terlambat: 0 };
    group.statusCounts[state] = (group.statusCounts[state] ?? 0) + 1;
    counts[state] = (counts[state] ?? 0) + 1;
    if (!query.status || state === query.status) group.total += 1;
    if (state === 'belum_dinilai' && toDateString(row.tanggalSelesai) < now) group.terlambat += 1;
    byDivision.set(row.divisionId, group);
  }
  const pending = (g) => (g.statusCounts.belum_dinilai ?? 0) + (g.statusCounts.perlu_perbaikan ?? 0);
  const sorted = [...byDivision.values()].filter((g) => g.total > 0).sort((a, b) => (b.statusCounts.menunggu_verifikasi ?? 0) - (a.statusCounts.menunggu_verifikasi ?? 0)
    || b.terlambat - a.terlambat || pending(b) - pending(a) || a.division.name.localeCompare(b.division.name, 'id'));
  const items = sorted.slice((query.page - 1) * query.limit, query.page * query.limit);
  const states = ['belum_dinilai', 'menunggu_verifikasi', 'perlu_perbaikan', 'siap_diunduh'];
  const { days } = await window();
  return { items, meta: { ...pageMeta(query, sorted.length), hariSebelumSelesai: days, statusCounts: Object.fromEntries(states.map((s) => [s, counts[s] ?? 0])) } };
}

async function getScoped(participantId, user, db = prisma) {
  const found = await db.participant.findFirst({ where: { id: participantId, deletedAt: null }, select });
  const [row] = found ? await withEvaluator([found], db) : [];
  if (!row || (user.role === 'divisi' && !inUnit(user, row.divisionId, row.workshopId))) throw notFound();
  return toItem(row, await settings.get('evaluation_predicates', db));
}

export async function get(participantId, user) {
  const item = await getScoped(participantId, user);
  const { deadline, days } = await window();
  return {
    ...forViewer(item, user),
    bisaDinilai: ['aktif', 'selesai'].includes(item.status) && item.tanggalSelesai <= deadline,
    hariSebelumSelesai: days,
    ...await aspectsFor(item).then(({ list, sumber }) => ({ aspekPenilaian: list, sumberAspek: sumber })),
    aspekKepribadian: await personalityFor(item),
    // Pengaturan yang berlaku untuk form Divisi; judul yang tersimpan bersama nilai ada di evaluation.kompetensiKeahlian.
    kompetensiKeahlian: skillOf(item),
  };
}

// PIC yang diberi tahu tentang peserta: PIC workshop peserta itu dan PIC tingkat divisi, bukan PIC workshop lain.
const channels = () => ['email', ...(dbisStatus().supportsNotifications ? ['dbis'] : [])];
const pics = (divisionId, workshopId, db) => db.user.findMany({ where: unitPicsWhere(divisionId, workshopId), select: { id: true, name: true, email: true } });

// Divisi mengisi atau memperbaiki nilai; aspek harus persis daftar yang berlaku untuk peserta (workshop, divisi, atau umum). Setelah sertifikat terbit, nilai terkunci.
export async function submit(participantId, body, user) {
  const item = await get(participantId, user);
  if (!item.bisaDinilai) throw new AppError(`Peserta ini belum bisa dinilai. Penilaian dibuka ${item.hariSebelumSelesai} hari sebelum tanggal selesai PKL.`, 409, 'INVALID_STATE');
  if (item.statusPenilaian === 'siap_diunduh') throw new AppError('Sertifikat peserta ini sudah terbit; nilai tidak bisa diubah lagi.', 409, 'INVALID_STATE');
  // Kompetensi dan unsur kepribadian dicocokkan per kelompok, jadi nama yang sama di dua kelompok tidak tertukar.
  const expected = [
    ...item.aspekPenilaian.map((nama) => ({ nama, kelompok: 'kompetensi' })),
    ...item.aspekKepribadian.map((nama) => ({ nama, kelompok: 'kepribadian' })),
  ];
  const key = (a) => `${a.kelompok}:${a.nama.toLowerCase()}`;
  const given = new Map(body.aspek.map((a) => [key(a), a.nilai]));
  if (body.aspek.length !== expected.length || expected.some((a) => !given.has(key(a)))) {
    const daftar = [item.aspekPenilaian.join(', '), item.aspekKepribadian.length ? `kepribadian ${item.aspekKepribadian.join(', ')}` : ''].filter(Boolean).join('; ');
    throw invalid([{ field: 'aspek', message: `Isi nilai untuk semua aspek: ${daftar}.` }]);
  }
  const aspek = expected.map((a) => ({ ...a, nilai: given.get(key(a)) }));
  const nilaiAkhir = finalScore(aspek);
  // Tanda tangan disimpan sebagai berkas sebelum transaksi, seperti unggahan lain, setelah isinya dipastikan PNG yang utuh.
  const png = cleanSignaturePng(Buffer.from(body.tandaTangan.split(',')[1], 'base64'));
  if (!png) throw invalid([{ field: 'tandaTangan', message: 'Gambar tanda tangan tidak bisa dibaca. Hapus lalu tanda tangani lagi.' }]);
  let signature;
  try {
    signature = await files.store({
      buffer: png, originalName: `tanda-tangan-${item.kodePeserta}.png`, category: 'tanda_tangan_nilai', uploadedBy: user.id,
    });
  } catch (error) {
    throw invalid([{ field: 'tandaTangan', message: error instanceof AppError ? error.message : 'Tanda tangan tidak bisa disimpan. Coba lagi.' }]);
  }
  return prisma.$transaction(async (tx) => {
    const data = {
      aspek, nilaiAkhir, catatan: body.catatan ?? null, status: 'menunggu_verifikasi', evaluatedBy: user.id, evaluatedAt: new Date(), reviewNote: null,
      kompetensiKeahlian: skillOf(item), correctedBy: null, correctedAt: null, signatureFileId: signature.id,
    };
    const saved = await tx.participantEvaluation.upsert({ where: { participantId }, create: { participantId, ...data }, update: data });
    await audit.log(tx, {
      entity: 'participants', entityId: participantId, action: 'penilaian',
      oldValue: item.evaluation ? { nilaiAkhir: item.evaluation.nilaiAkhir, aspek: item.evaluation.aspek } : null, newValue: { nilaiAkhir, aspek }, userId: user.id,
    });
    return saved;
  }).then(() => get(participantId, user));
}

// HRD mengembalikan nilai ke Divisi dengan alasan; PIC penempatan peserta diberi tahu lewat notifikasi aplikasi (2026-11-19).
export async function returnForFix(participantId, alasan, user) {
  const item = await getScoped(participantId, user);
  if (item.statusPenilaian !== 'menunggu_verifikasi') throw new AppError('Hanya nilai yang menunggu verifikasi yang bisa dikembalikan.', 409, 'INVALID_STATE');
  await prisma.$transaction(async (tx) => {
    await tx.participantEvaluation.update({ where: { participantId }, data: { status: 'perlu_perbaikan', reviewNote: alasan } });
    await audit.log(tx, { entity: 'participants', entityId: participantId, action: 'penilaian_dikembalikan', reason: alasan, userId: user.id });
    await inbox.notify(tx, {
      recipients: await pics(item.divisionId, item.workshop?.id ?? null, tx), jenis: 'nilai-perlu-perbaikan',
      judul: `Nilai ${item.nama} dikembalikan HRD`, isi: `Perbaiki nilai lalu kirim lagi. Alasan: ${alasan}`,
      tautan: `/penilaian/${participantId}`, relatedType: 'participant', relatedId: participantId,
    });
  });
  return get(participantId, user);
}

const nextCertificateNumber = (tx, date) => companies.nextOfficialNumber(tx, 'sertifikat', date);

// Bahan sertifikat (template klien). Penanda tangan sertifikat memakai penanda tangan surat bila belum diisi; kontak di
// kop dari pengaturan hrd_contact. Gambar yang hilang atau rusak dilewati.
async function readImage(fileId) {
  if (!fileId) return null;
  try {
    return await readFile((await files.getGeneratedForDownload(fileId)).absolutePath);
  } catch {
    return null;
  }
}
async function certificateCompany(db) {
  const c = await companies.getActive(db);
  const contact = await settings.get('hrd_contact', db);
  return {
    name: c.nama, address: c.alamat, city: c.kota, tema: c.tema, phone: c.telepon ?? contact?.phone ?? null, email: c.email ?? contact?.email ?? null,
    formCode: c.kodeFormulirSertifikat ?? null, logo: await readImage(c.logoFileId),
    ...await certificateSigner(),
  };
}
// Satu tabel daftar nilai: baris dengan predikat huruf, lalu rata-rata. Kelompok tanpa nilai (nilai lama tanpa unsur
// kepribadian) menghasilkan null dan tabelnya tidak dicetak.
function scoreTable(aspek, kelompok, predicates) {
  const letter = (n) => { const g = gradeOf(n, predicates); return g?.huruf ?? g?.nama ?? ''; };
  const rows = aspek.filter((a) => (a.kelompok ?? 'kompetensi') === kelompok).map((a) => ({ nama: a.nama, nilai: a.nilai, huruf: letter(a.nilai) }));
  if (!rows.length) return null;
  const rata = Math.round(mean(rows));
  return { rows, rata, huruf: letter(rata) };
}

// HRD memverifikasi: sertifikat PDF terbit setelah masa PKL habis, peserta menerima email (dan DBIS bila didukung)
// berisi tautan status baru untuk mengunduhnya.
// Koreksi HRD saat finalisasi, sebelum sertifikat terbit (permintaan pengguna 2026-11-10): HRD boleh membetulkan nama,
// urutan, jumlah, dan nilai kompetensi, nilai unsur kepribadian, serta kompetensi keahlian, tanpa mengembalikan ke Divisi.
// Nama unsur kepribadian tetap seperti saat dinilai. Status tetap menunggu verifikasi; koreksi tercatat di audit log.
export async function correct(participantId, body, user) {
  const item = await getScoped(participantId, user);
  if (item.statusPenilaian !== 'menunggu_verifikasi') throw new AppError('Koreksi hanya untuk nilai yang menunggu verifikasi.', 409, 'INVALID_STATE');
  const old = item.evaluation;
  const kompetensi = body.aspek.filter((a) => a.kelompok === 'kompetensi');
  const kepribadian = body.aspek.filter((a) => a.kelompok === 'kepribadian');
  const oldPersonality = old.aspek.filter((a) => a.kelompok === 'kepribadian').map((a) => a.nama);
  const errors = [];
  if (!kompetensi.length) errors.push({ field: 'aspek', message: 'Sisakan minimal satu kompetensi.' });
  if (kompetensi.length > 12) errors.push({ field: 'aspek', message: 'Paling banyak 12 kompetensi.' });
  const names = kompetensi.map((a) => a.nama.toLowerCase());
  if (new Set(names).size !== names.length) errors.push({ field: 'aspek', message: 'Nama kompetensi tidak boleh sama.' });
  if (kepribadian.length !== oldPersonality.length || kepribadian.some((a, i) => a.nama !== oldPersonality[i])) {
    errors.push({ field: 'aspek', message: `Unsur kepribadian harus tetap: ${oldPersonality.join(', ') || 'tidak ada'}.` });
  }
  if (errors.length) throw invalid(errors);
  const aspek = [...kompetensi, ...kepribadian].map(({ nama, kelompok, nilai }) => ({ nama, kelompok, nilai }));
  const nilaiAkhir = finalScore(aspek);
  const kompetensiKeahlian = body.kompetensiKeahlian || skillOf(item);
  await prisma.$transaction(async (tx) => {
    await tx.participantEvaluation.update({
      where: { participantId }, data: { aspek, nilaiAkhir, kompetensiKeahlian, correctedBy: user.id, correctedAt: new Date() },
    });
    await audit.log(tx, {
      entity: 'participants', entityId: participantId, action: 'koreksi_penilaian',
      oldValue: { aspek: old.aspek, nilaiAkhir: old.nilaiAkhir, kompetensiKeahlian: old.kompetensiKeahlian || skillOf(item) },
      newValue: { aspek, nilaiAkhir, kompetensiKeahlian }, userId: user.id,
    });
  });
  return get(participantId, user);
}

// Sertifikat terbit setelah masa PKL habis: paling cepat sehari sesudah tanggal selesai, hari yang sama dengan status
// peserta berpindah ke Selesai (participant-jobs). Hari terakhir PKL masih termasuk masa PKL (permintaan pengguna 2026-11-17).
const issuableFrom = (item) => addDays(item.tanggalSelesai, 1);

// Isi PDF sertifikat dari nilai yang tersimpan, termasuk koreksi HRD. Dipakai saat terbit dan saat pratinjau.
async function certificateInput(item, db, { nomor, date }) {
  const predicates = await settings.get('evaluation_predicates', db);
  return {
    company: await certificateCompany(db), nomor, tanggal: longDate(date), predikat: item.predikat,
    peserta: {
      nama: item.nama, nisnNim: item.nisnNim, sekolah: item.school.name, kompetensiKeahlian: item.evaluation.kompetensiKeahlian || skillOf(item),
      mulai: longDate(item.tanggalMasuk), selesai: longDate(item.tanggalSelesai),
    },
    kompetensi: scoreTable(item.evaluation.aspek, 'kompetensi', predicates),
    kepribadian: scoreTable(item.evaluation.aspek, 'kepribadian', predicates),
    penanggungJawab: item.evaluation.evaluator?.name ?? null,
    // Tanda tangan Divisi saat mengirim nilai (2026-11-20); nilai lama tanpa tanda tangan dicetak tanpa gambar.
    // Diperiksa lagi karena tanda tangan yang tersimpan sebelum 2026-12-28 belum diperiksa isinya.
    tandaTanganPenanggungJawab: cleanSignaturePng(await readImage(item.evaluation.signatureFileId)),
  };
}

// Pratinjau sertifikat untuk HRD sebelum terbit, juga selama PKL masih berjalan (permintaan pengguna 2026-11-17).
// Nomor belum diambil sehingga urutan nomor tidak bergeser, PDF bertanda PRATINJAU dan tidak disimpan, dan status
// penilaian tidak berubah. Tanggal di sertifikat adalah tanggal paling cepat sertifikat bisa terbit.
export async function previewCertificate(participantId, user) {
  const item = await getScoped(participantId, user);
  if (!item.evaluation) throw new AppError('Divisi belum mengisi nilai peserta ini, jadi sertifikatnya belum bisa dipratinjau.', 409, 'INVALID_STATE');
  if (item.statusPenilaian === 'siap_diunduh') throw new AppError('Sertifikat peserta ini sudah terbit. Buka sertifikatnya dari halaman penilaian.', 409, 'INVALID_STATE');
  const now = today();
  const from = issuableFrom(item);
  const buffer = await renderCertificatePdf({ ...await certificateInput(item, prisma, { nomor: null, date: now < from ? from : now }), preview: true });
  return { kodePeserta: item.kodePeserta, buffer };
}

export async function verify(participantId, user) {
  const item = await getScoped(participantId, user);
  if (item.statusPenilaian !== 'menunggu_verifikasi') throw new AppError('Hanya nilai yang menunggu verifikasi yang bisa diverifikasi.', 409, 'INVALID_STATE');
  const date = today();
  if (date < issuableFrom(item)) {
    throw new AppError(`Sertifikat terbit setelah masa PKL habis (selesai ${longDate(item.tanggalSelesai)}). Verifikasi bisa dilakukan mulai ${longDate(issuableFrom(item))}.`, 409, 'INVALID_STATE');
  }
  await prisma.$transaction(async (tx) => {
    const nomor = await nextCertificateNumber(tx, date);
    const pdf = await renderCertificatePdf(await certificateInput(item, tx, { nomor, date }));
    const file = await files.storeGenerated({ buffer: pdf, originalName: `Sertifikat-${item.kodePeserta}.pdf`, mime: 'application/pdf', ext: 'pdf', category: 'sertifikat', uploadedBy: user.id }, tx);
    await tx.participantEvaluation.update({
      where: { participantId }, data: { status: 'siap_diunduh', verifiedBy: user.id, verifiedAt: new Date(), certificateNumber: nomor, certificateFileId: file.id, reviewNote: null },
    });
    await audit.log(tx, { entity: 'participants', entityId: participantId, action: 'sertifikat_terbit', newValue: { nomor, nilaiAkhir: item.evaluation.nilaiAkhir }, userId: user.id });
    // Tautan unduh lewat halaman status pengajuan; peserta hasil impor (tanpa pengajuan atau email) mengambil sertifikatnya
    // dari HRD, yang mengunduhnya di detail peserta.
    if (!item.applicationStudentId || !item.email) return;
    const token = generateToken();
    const ttlDays = await settings.get('status_link_ttl_days', tx);
    await authRepository.createSecureToken({
      tokenHash: hashToken(token), purpose: 'status_pengajuan', subjectType: 'application_student', subjectId: item.applicationStudentId,
      expiresAt: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
    }, tx);
    for (const channel of channels()) {
      await notifications.enqueue(tx, {
        channel, recipient: item.email, template: 'sertifikat-siap',
        data: { name: item.nama, nomor, url: `${env.appBaseUrl}/status/${token}` },
        relatedType: 'participant', relatedId: participantId,
      });
    }
  });
  return get(participantId, user);
}

// Sertifikat untuk tautan status publik: hanya bila sudah siap diunduh.
export async function certificateForStudent(applicationStudentId) {
  const row = await prisma.participant.findFirst({
    where: { applicationStudentId, deletedAt: null },
    select: { evaluation: { select: { status: true, certificateNumber: true, certificateFileId: true } } },
  });
  return row?.evaluation?.status === 'siap_diunduh' ? row.evaluation : null;
}

// Pengingat ke PIC divisi: H-n tanggal selesai (sama dengan jendela penilaian) untuk peserta yang belum dinilai, dan sekali lagi setelah tanggal
// selesai bila nilainya masih belum ada atau masih perlu perbaikan. Dicegah ganda oleh reminder_logs.
export async function sendEvaluationReminders(date = today()) {
  const { deadline, days } = await window(date);
  const rows = await withEvaluator(await prisma.participant.findMany({
    where: {
      deletedAt: null, status: { in: ['aktif', 'selesai'] }, tanggalSelesai: { lte: fromDateString(deadline), gte: fromDateString(addDays(date, -30)) },
      OR: [{ evaluation: { is: null } }, { evaluation: { is: { status: 'perlu_perbaikan' } } }],
    },
    select: {
      id: true, nama: true, kodePeserta: true, divisionId: true, workshopId: true, tanggalSelesai: true,
      division: { select: { id: true, name: true } }, workshop: { select: { id: true, name: true } },
    },
  }));
  // Pengingat dikelompokkan per satuan penilai (divisi dan workshop; peserta rolling ke divisi yang paling lama diikuti),
  // karena PIC workshop hanya diingatkan soal workshopnya.
  const byUnit = new Map();
  for (const row of rows) {
    const end = toDateString(row.tanggalSelesai);
    const [type, when] = end < date ? ['penilaian_lewat', end] : ['penilaian', addDays(end, -days)];
    const key = `${row.divisionId}:${row.workshopId ?? ''}`;
    if (!byUnit.has(key)) byUnit.set(key, { divisionId: row.divisionId, workshopId: row.workshopId, items: [] });
    byUnit.get(key).items.push({ ...row, end, type, when });
  }
  let reminded = 0;
  for (const { divisionId, workshopId, items } of byUnit.values()) {
    await prisma.$transaction(async (tx) => {
      const due = [];
      for (const item of items) if (await reminders.claim(item.type, item.id, item.when, tx)) due.push(item);
      if (!due.length) return;
      const daftar = due.map((p) => `- ${p.nama} (${p.kodePeserta}), selesai ${longDate(p.end)}`).join('\n');
      const recipients = await pics(divisionId, workshopId, tx);
      // Staf diingatkan lewat notifikasi aplikasi (2026-11-19), bukan email; DBIS tetap bila adapternya mendukung.
      await inbox.notify(tx, {
        recipients, jenis: 'pengingat-penilaian', judul: `${due.length} peserta perlu dinilai`,
        isi: `${inbox.nameList(due.map((p) => p.nama))} di ${due[0].division.name}. Beri nilai akhir supaya sertifikatnya bisa diterbitkan.`,
        tautan: '/penilaian?status=belum_dinilai', relatedType: 'evaluation_reminder',
      });
      if (dbisStatus().supportsNotifications) {
        for (const pic of recipients) {
          await notifications.enqueue(tx, {
            channel: 'dbis', recipient: pic.email, template: 'pengingat-penilaian',
            data: { name: pic.name, jumlah: due.length, divisi: due[0].division.name, daftar, url: `${env.appBaseUrl}/penilaian?status=belum_dinilai` },
            relatedType: 'evaluation_reminder',
          });
        }
      }
      reminded += due.length;
    });
  }
  return { reminded };
}

// Verifikasi beberapa nilai sekaligus dari kelompok divisi. Setiap peserta diverifikasi dengan aturan yang sama seperti
// satu per satu (status, masa PKL sudah habis, nomor sertifikat) di transaksinya sendiri; yang gagal dilaporkan tanpa
// membatalkan yang berhasil.
export async function bulkVerify({ participantIds }, user) {
  const names = new Map((await prisma.participant.findMany({ where: { id: { in: participantIds } }, select: { id: true, nama: true } })).map((r) => [r.id, r.nama]));
  const berhasil = [];
  const gagal = [];
  for (const id of participantIds) {
    try {
      await verify(id, user);
      berhasil.push(id);
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      gagal.push({ id, nama: names.get(id) ?? null, message: error.message });
    }
  }
  return { berhasil, gagal };
}
