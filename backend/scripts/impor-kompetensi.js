// Impor daftar kompetensi sertifikat PKL per divisi dari file klien (HR, 2026-11-16).
//
//   node scripts/impor-kompetensi.js <Kompetensi_Sertifikat_PKL_per_Divisi.xlsx> [--terapkan]
//   node scripts/impor-kompetensi.js <file.xlsx> --sql <migration.sql>
//
// Data file klien 2026-11-16 sudah dipasang lewat migration 20261116140000_kompetensi_klien_per_divisi (dibuat dengan
// --sql), jadi server cukup menjalankan `prisma migrate deploy`. Skrip ini untuk file versi berikutnya: --sql menulis
// migration baru tanpa menyentuh database, yang cocok untuk server karena ikut deploy otomatis.
//
// Tanpa --terapkan skrip hanya membaca dan melaporkan apa yang akan berubah. Isi file adalah acuan (keputusan pengguna
// 2026-11-16: "ini data konkret dari client, kita ngikut ini"); hanya salah ketik, butir ganda, dan butir yang bukan
// kompetensi yang dirapikan (SALAH_KETIK, BUKAN_KOMPETENSI), dan setiap perapian ditulis di laporan. Skrip boleh
// dijalankan ulang.
//
// Aturan:
// - Sumber: sheet "Daftar Kompetensi", kolom "Divisi / Sheet" dan "Kompetensi pada Sertifikat" (satu butir per baris,
//   bernomor "1. ..."). Sheet per divisi isinya sama dan tidak dibaca.
// - Butir di akhir daftar yang termasuk unsur kepribadian (DISIPLIN, TANGGUNG JAWAB, KOMUNIKASI, ETOS KERJA, ANTUSIAS
//   BELAJAR, atau KEAKTIFAN, AWARENESS, KEPEDULIAN, KETELITIAN, KEJUJURAN) menjadi unsur kepribadian; sisanya kompetensi.
//   Unsur yang sama dengan pengaturan evaluation_personality perusahaan itu disimpan kosong, supaya tetap ikut pengaturan.
// - Nama di file adalah nama sheet, jadi dipasangkan ke divisi (dan workshop) yang ada lewat PEMETAAN di bawah. Nama
//   yang tidak ada di PEMETAAN dan belum ada sebagai divisi DTECH dibuat sebagai divisi baru DTECH tanpa workshop.
// - Predikat (>=90 A, >=80 B, >=70 C, >=60 D, sisanya E) sudah menjadi bawaan pengaturan; baris evaluation_predicates
//   yang pernah disimpan dengan isi lain diganti dengan bawaan itu.
import { Prisma } from '@prisma/client';
import ExcelJS from 'exceljs';
import { settingDefinitions } from '../src/config/settings-definitions.js';
import { prisma } from '../src/config/prisma.js';
import { runWithCompany } from '../src/utils/company-context.js';

const args = process.argv.slice(2);
const APPLY = args.includes('--terapkan');
const SQL_OUT = args.includes('--sql') ? args[args.indexOf('--sql') + 1] : null;
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--sql');
if (!file || (args.includes('--sql') && !SQL_OUT)) {
  console.error('Pakai: node scripts/impor-kompetensi.js <file.xlsx> [--terapkan | --sql <migration.sql>]');
  process.exit(1);
}

const PERSONALITY = new Set([
  'DISIPLIN', 'TANGGUNG JAWAB', 'KOMUNIKASI', 'ETOS KERJA', 'ANTUSIAS BELAJAR',
  'KEAKTIFAN', 'AWARENESS', 'KEPEDULIAN', 'KETELITIAN', 'KEJUJURAN',
]);

// Nama sheet di file -> penempatan di E-PKL: [kode perusahaan, nama divisi, nama workshop (opsional)]. Satu sheet boleh
// dipasang ke beberapa divisi yang di E-PKL tercatat terpisah (mis. tiga divisi Assembly dari sheet PKL klien).
const PEMETAAN = {
  'Proto Casting': [['dtech', 'PROTO CASTING']],
  Punch: [['dtech', 'PUNCH']],
  'Inventory & Logistic': [['dtech', 'INVENTORY PF'], ['dtech', 'INVENTORY AU'], ['dtech', 'INVENTORY WELDING'], ['bmi', 'INVENTORY']],
  Laser: [['dtech', 'Laser Cutting']],
  Painting: [['dtech', 'Painting']],
  'IT SUPPORT': [['dtech', 'IT SUPPORT']],
  Assembly: [['dtech', 'ASSEMBLY PART'], ['dtech', 'ASSEMBLY (Imam)'], ['dtech', 'ASSEMBLY TS (ILHAM)']],
  Welding: [['dtech', 'WELDING']],
  'Marketing Retur': [['bmi', 'MARKETING RETURN']],
  'Integrator Electrical': [['dtech', 'Integrator Electrical']],
  Anodize: [['dtech', 'ANODIZE']],
  'Operator CNC': [['dtech', 'OP CNC']],
  Machining: [['dtech', 'MACHINING']],
  Bubut: [['dtech', 'BUBUT']],
  Procurement: [['dtech', 'PROCUREMENT']],
  Cutting: [['dtech', 'CUTTING'], ['dtech', 'CUTTING - PROCUREMENT (RADEN)']],
  'AV Moto': [['bmi', 'AV Moto']],
  Bending: [['dtech', 'BENDING']],
  Casting: [['bmi', 'Casting']],
  CDI: [['bmi', 'CDI']],
  DESIGN: [['dtech', 'Design']],
  'Operator CNC Muhasa': [['bmi', 'PRODUKSI', 'WORKSHOP MUHASA']],
  'Inj. Molding': [['bmi', 'MOLDING']],
  'Marketing mekanikcontent': [['dtech', 'Marketing - Content']],
  Setting: [['dtech', 'Setting Assembly']],
};

// Perapian isi file (permintaan pengguna 2026-11-16: salah ketik di file klien diperbaiki di sini, file aslinya tidak
// diubah). Kata yang salah ketik diganti utuh per kata; setelah itu butir yang menjadi sama dengan butir sebelumnya
// dibuang (mis. Welding "MEMAAMI GAMBAR" menjadi duplikat "MEMAHAMI GAMBAR").
const SALAH_KETIK = [
  ['PENGOPRASIAN', 'PENGOPERASIAN'], ['MATRIAL', 'MATERIAL'], ['RETUN', 'RETURN'], ['PENGUNAAN', 'PENGGUNAAN'],
  ['Prosses', 'Proses'], ['terhdap', 'terhadap'], ['PANDATAAN', 'PENDATAAN'], ['COOLENT', 'COOLANT'],
  ['MENGUPULKAN', 'MENGUMPULKAN'], ['ASSAMBLY', 'ASSEMBLY'], ['PONTENSI', 'POTENSI'], ['Fasilititas', 'Fasilitas'],
  ['MEMAAMI', 'MEMAHAMI'], ['intervie', 'interview'], ['POSES', 'PROSES'],
  // "MESINANGKA" di Setting: "MESIN" yang tersambung dengan sisa ketikan.
  ['MESINANGKA', 'MESIN'],
  // Design dan Arsitek: perangkat lunak gambar teknik adalah CAD.
  ['SAD', 'CAD'],
];
// Bukan kompetensi: kolom predikat dan kolom identitas yang ikut tersalin dari sheet sumber (R&D, GA, QC).
const BUKAN_KOMPETENSI = [/\(predikat\)\s*$/i, /^asal sekolah$/i];
// Butir yang sudah tercakup butir lain di daftar yang sama (keputusan pengguna 2026-11-16: kesalahan pengisian). Butir
// pertama dibuang bila butir kedua ada, mis. After Sales CNC dan Aftersales.
const TERCAKUP = [['PENGECEKAN PART STOK ELEKTRIKAL', 'PENGECEKAN PART STOK ELEKTRIKAL & MEKANIKAL']];

function tidy(sheet, items, notes) {
  const out = [];
  for (const raw of items) {
    if (BUKAN_KOMPETENSI.some((re) => re.test(raw))) {
      notes.push(`${sheet}: "${raw}" dibuang (bukan kompetensi)`);
      continue;
    }
    let fixed = raw;
    for (const [wrong, right] of SALAH_KETIK) fixed = fixed.replace(new RegExp(`\\b${wrong}\\b`, 'g'), right);
    if (fixed !== raw) notes.push(`${sheet}: "${raw}" menjadi "${fixed}"`);
    if (out.some((x) => x.toLowerCase() === fixed.toLowerCase())) {
      notes.push(`${sheet}: "${fixed}" dibuang (sudah ada)`);
      continue;
    }
    out.push(fixed);
  }
  const lower = out.map((x) => x.toLowerCase());
  return out.filter((item) => {
    const rule = TERCAKUP.find(([part, whole]) => item.toLowerCase() === part.toLowerCase() && lower.includes(whole.toLowerCase()));
    if (rule) notes.push(`${sheet}: "${item}" dibuang (sudah tercakup "${rule[1]}")`);
    return !rule;
  });
}

const text = (value) => {
  if (value && typeof value === 'object') return value.result ?? value.text ?? value.richText?.map((t) => t.text).join('') ?? '';
  return value ?? '';
};
const same = (a, b) => a.length === b.length && a.every((x, i) => x.toLowerCase() === b[i].toLowerCase());

async function readFile(path, notes) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(path);
  const sheet = workbook.getWorksheet('Daftar Kompetensi');
  if (!sheet) throw new Error('Sheet "Daftar Kompetensi" tidak ditemukan.');
  const entries = [];
  sheet.eachRow((row, n) => {
    if (n <= 3) return;
    const name = String(text(row.getCell(2).value)).trim();
    const items = String(text(row.getCell(4).value)).split('\n').map((s) => s.replace(/^\d+\.\s*/, '').trim()).filter(Boolean);
    if (!name || !items.length) return;
    let cut = items.length;
    while (cut > 0 && PERSONALITY.has(items[cut - 1].toUpperCase())) cut -= 1;
    const declared = Number(text(row.getCell(3).value));
    if (declared && declared !== items.length) console.warn(`  Peringatan: ${name} tertulis ${declared} kompetensi, terbaca ${items.length}.`);
    entries.push({ name, kompetensi: tidy(name, items.slice(0, cut), notes), kepribadian: items.slice(cut) });
  });
  return entries;
}

// Migration SQL: divisi dicocokkan per kode perusahaan dan nama tanpa memandang huruf besar kecil, divisi yang belum ada
// dibuat, dan unsur kepribadian yang sama dengan bawaan pengaturan disimpan NULL. Aman dijalankan di database mana pun
// (yang tidak cocok dilewati) dan pada database yang sudah diimpor lewat --terapkan.
function toSql(entries, notes) {
  const q = (value) => `'${String(value).replace(/'/g, "''")}'`;
  const json = (list) => `${q(JSON.stringify(list))}::jsonb`;
  const umum = settingDefinitions.evaluation_personality.value;
  const lines = [
    '-- Daftar kompetensi sertifikat PKL per divisi dari HR klien (docs/Kompetensi_Sertifikat_PKL_per_Divisi.xlsx, 2026-11-16).',
    '-- Dibuat oleh: node scripts/impor-kompetensi.js <file> --sql <berkas ini>. Perapian isi file:',
    ...notes.map((n) => `--   ${n}`),
    '',
  ];
  for (const e of entries) {
    const kepribadian = same(e.kepribadian, umum) ? 'NULL' : json(e.kepribadian);
    for (const [kode, divisionName, workshopName] of PEMETAAN[e.name] ?? [['dtech', e.name]]) {
      lines.push(`-- ${e.name}`);
      if (!PEMETAAN[e.name]) {
        lines.push(`INSERT INTO "divisions" ("company_id", "name", "updated_at") SELECT c."id", ${q(divisionName)}, CURRENT_TIMESTAMP FROM "companies" c
  WHERE c."kode" = ${q(kode)} AND NOT EXISTS (SELECT 1 FROM "divisions" d WHERE d."company_id" = c."id" AND lower(d."name") = lower(${q(divisionName)}));`);
      }
      const match = `d."company_id" = c."id" AND c."kode" = ${q(kode)} AND lower(d."name") = lower(${q(divisionName)})`;
      if (workshopName) {
        lines.push(`UPDATE "workshops" w SET "aspek_penilaian" = ${json(e.kompetensi)}, "aspek_kepribadian" = ${kepribadian}, "updated_at" = CURRENT_TIMESTAMP
  FROM "divisions" d, "companies" c WHERE w."division_id" = d."id" AND ${match} AND lower(w."name") = lower(${q(workshopName)});`);
      } else {
        lines.push(`UPDATE "divisions" d SET "aspek_penilaian" = ${json(e.kompetensi)}, "aspek_kepribadian" = ${kepribadian}, "updated_at" = CURRENT_TIMESTAMP
  FROM "companies" c WHERE ${match};`);
      }
    }
  }
  lines.push('', '-- Predikat dari file klien (>=90 A, >=80 B, >=70 C, >=60 D, sisanya E); pengaturan yang pernah disimpan diganti.');
  lines.push(`UPDATE "settings" SET "value" = ${json(settingDefinitions.evaluation_predicates.value)}, "updated_at" = CURRENT_TIMESTAMP WHERE "key" = 'evaluation_predicates';`);
  return `${lines.join('\n')}\n`;
}

async function main() {
  const notes = [];
  const entries = await readFile(file, notes);
  if (SQL_OUT) {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(SQL_OUT, toSql(entries, notes));
    console.log(`${entries.length} sheet ditulis ke ${SQL_OUT} (${notes.length} perapian).`);
    return;
  }
  const companies = Object.fromEntries((await prisma.company.findMany({ select: { id: true, kode: true } })).map((c) => [c.kode, c.id]));
  const umum = {};
  for (const [kode, id] of Object.entries(companies)) {
    umum[kode] = await runWithCompany(id, async () => {
      const row = await prisma.setting.findFirst({ where: { key: 'evaluation_personality', companyId: id } });
      return row?.value ?? settingDefinitions.evaluation_personality.value;
    });
  }

  // Butir yang ditolak validasi aplikasi (lebih dari 12, nama di luar 2 sampai 100 huruf, nama sama) dilaporkan dulu.
  const problems = [];
  for (const e of entries) {
    for (const [label, list] of [['kompetensi', e.kompetensi], ['kepribadian', e.kepribadian]]) {
      if (list.length > 12) problems.push(`${e.name}: ${list.length} ${label}, paling banyak 12`);
      const bad = list.filter((x) => x.length < 2 || x.length > 100);
      if (bad.length) problems.push(`${e.name}: nama ${label} di luar 2 sampai 100 huruf: ${bad.join(' | ')}`);
      if (new Set(list.map((x) => x.toLowerCase())).size !== list.length) problems.push(`${e.name}: ada nama ${label} yang sama`);
    }
  }
  if (problems.length) {
    console.error('File tidak bisa diimpor:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }

  const plan = [];
  await runWithCompany(null, async () => {
    for (const e of entries) {
      const targets = PEMETAAN[e.name] ?? [['dtech', e.name]];
      for (const [kode, divisionName, workshopName] of targets) {
        const companyId = companies[kode];
        const division = await prisma.division.findFirst({ where: { companyId, name: { equals: divisionName, mode: 'insensitive' } } });
        const workshop = division && workshopName
          ? await prisma.workshop.findFirst({ where: { divisionId: division.id, name: { equals: workshopName, mode: 'insensitive' } } })
          : null;
        if (workshopName && !workshop) throw new Error(`Workshop ${workshopName} di ${divisionName} (${kode}) tidak ditemukan.`);
        const kepribadian = same(e.kepribadian, umum[kode]) ? null : e.kepribadian;
        plan.push({ sheet: e.name, kode, companyId, divisionName, division, workshop, kompetensi: e.kompetensi, kepribadian });
      }
    }
  });

  const created = plan.filter((p) => !p.division);
  console.log(`${entries.length} sheet, ${plan.length} penempatan. ${APPLY ? 'Diterapkan.' : 'Uji coba, tanpa perubahan (tambahkan --terapkan).'}`);
  for (const p of plan) {
    const where = `${p.kode.toUpperCase()} ${p.division?.name ?? `${p.divisionName} (divisi baru)`}${p.workshop ? `, ${p.workshop.name}` : ''}`;
    console.log(`- ${p.sheet} -> ${where}: ${p.kompetensi.length} kompetensi, kepribadian ${p.kepribadian ? p.kepribadian.join(', ') : 'ikut pengaturan'}`);
  }
  console.log(`Divisi baru: ${created.length}.`);
  console.log(`Perapian isi file (${notes.length}):`);
  for (const note of notes) console.log(`  - ${note}`);

  // Divisi yang ada tetapi tidak disebut file tetap memakai daftar umum; disebutkan supaya bisa dipetakan kelak.
  // Divisi yang hanya salah satu workshop-nya dipetakan (mis. PRODUKSI BMI lewat WORKSHOP MUHASA) tetap disebut.
  const touched = new Set(plan.filter((p) => p.division && !p.workshop).map((p) => p.division.id));
  const untouched = await runWithCompany(null, () => prisma.division.findMany({ where: { isActive: true, id: { notIn: [...touched] } }, select: { name: true, companyId: true } }));
  const kodeOf = Object.fromEntries(Object.entries(companies).map(([k, id]) => [id, k.toUpperCase()]));
  if (untouched.length) console.log(`Divisi aktif tanpa daftar dari file (tetap memakai kompetensi umum): ${untouched.map((d) => `${kodeOf[d.companyId]} ${d.name}`).join(', ')}.`);

  const predicates = settingDefinitions.evaluation_predicates.value;
  const stalePredicates = await runWithCompany(null, () => prisma.setting.findMany({ where: { key: 'evaluation_predicates' } }));
  const outdated = stalePredicates.filter((row) => !same(row.value, predicates));
  console.log(`Predikat: ${outdated.length ? `${outdated.length} pengaturan perusahaan diganti` : 'bawaan sudah dipakai'} (${predicates.join(', ')}).`);

  if (!APPLY) return;
  await runWithCompany(null, () => prisma.$transaction(async (tx) => {
    for (const p of plan) {
      // Divisi baru dicari lagi di dalam transaksi, karena satu nama bisa muncul dua kali di rencana.
      let division = p.division ?? await tx.division.findFirst({ where: { companyId: p.companyId, name: p.divisionName } });
      if (!division) division = await tx.division.create({ data: { companyId: p.companyId, name: p.divisionName } });
      const values = { aspekPenilaian: p.kompetensi, aspekKepribadian: p.kepribadian ?? Prisma.DbNull };
      if (p.workshop) await tx.workshop.update({ where: { id: p.workshop.id }, data: values });
      else await tx.division.update({ where: { id: division.id }, data: values });
      await tx.auditLog.create({
        data: {
          entity: p.workshop ? 'workshops' : 'divisions', entityId: p.workshop?.id ?? division.id, action: 'impor_kompetensi', companyId: p.companyId,
          newValue: { sumber: p.sheet, aspekPenilaian: p.kompetensi, aspekKepribadian: p.kepribadian ?? [] },
        },
      });
    }
    for (const row of outdated) {
      await tx.setting.update({ where: { id: row.id }, data: { value: predicates } });
      await tx.auditLog.create({ data: { entity: 'settings', entityId: row.id, action: 'update', oldValue: row.value, newValue: predicates, companyId: row.companyId } });
    }
  }, { timeout: 60000 }));
  console.log('Selesai.');
}

main()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
