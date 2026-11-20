// Impor peserta PKL yang masih berjalan dari sheet klien (docs/multi-perusahaan.md tahap 5, review klien butir 17).
//
//   node scripts/impor-sheet-pkl.js --dtech <data-pkl-dtech.xlsx> --bmi <data-pkl-bmi.xlsx> [--terapkan]
//
// Tanpa --terapkan skrip hanya membaca dan melaporkan ringkasan (tanpa nama atau data pribadi). Berkas sheet berisi data
// pribadi siswa, jadi simpan di luar repo dan hapus setelah impor. Skrip boleh dijalankan ulang: peserta yang sudah ada
// (perusahaan, nama, sekolah, dan tanggal masuk sama) dilewati.
//
// Aturan yang dipakai (keputusan pengguna 2026-11-09):
// - Sumber utama tab "PKL Berjalan 2026 (new)" (DTECH) dan "PKL Aktif" (BMI); hanya peserta yang tanggal selesainya hari
//   ini atau nanti. Tab berisi beberapa salinan blok, jadi satu orang (nama + sekolah) diambil sekali, periode terbaru.
// - Perusahaan BMI bila keterangan BMI atau namanya ada di tab PKL Aktif BMI; selain itu DTECH ("Kampus" adalah jenis
//   instansi, bukan perusahaan).
// - Area workshop menjadi Workshop di bawah divisinya. Divisi, workshop, sekolah, dan jurusan dibuat bila belum ada.
// - Data diri (rekening, NIK, nama sesuai KTP/KK, tanggal lahir, HP, email) dari tab "DATA DIRI PKL DTECH"; BPJS dari
//   tab "Data PKL" dan kolom BPJS BMI; surat pernyataan dari tab "Copy of Data PKL" dan kolom PERNYATAAN BMI; PIC dari
//   kolom PIC dan PENANGGUNG JAWAB. NIK dan nomor rekening disimpan terenkripsi.
import ExcelJS from 'exceljs';
import { prisma } from '../src/config/prisma.js';
import { runWithCompany } from '../src/utils/company-context.js';
import { encrypt } from '../src/utils/crypto.js';
import { addDays, today } from '../src/utils/dates.js';
import { nextDocumentNumber } from '../src/utils/document-number.js';
import { canonicalDivisionName, properCase, supervisorOf } from '../src/modules/references/division-names.js';

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const APPLY = args.includes('--terapkan');
const TODAY = today();

const MONTHS = {
  januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12,
  january: 1, february: 2, march: 3, may: 5, june: 6, july: 7, august: 8, october: 10, december: 12,
  jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, sept: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12,
};
const pad = (n) => String(n).padStart(2, '0');
// Sel tanggal di sheet bercampur: tanggal Excel, angka seri, dan teks "12 Januari 2026" atau "08 June 2026".
function toDate(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') return addDays('1899-12-30', Math.round(value));
  const text = String(value ?? '').trim();
  if (/^\d+(\.0+)?$/.test(text)) return addDays('1899-12-30', Number(text));
  const m = text.match(/^(\d{1,2})[\s-]+([A-Za-z]+)[\s-]+(\d{4})$/);
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(m[1])}`;
  const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : null;
}
const clean = (value) => {
  if (value && typeof value === 'object' && 'text' in value) return String(value.text).trim();
  if (value && typeof value === 'object' && 'result' in value) return String(value.result ?? '').trim();
  return value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim();
};
const key = (text) => clean(text).toLowerCase();

// Baris sebuah tab sebagai objek per judul kolom. Baris judul dicari dari baris yang memuat kolom NAMA; baris judul yang
// berulang di dalam tab (salinan blok) dilewati.
function rowsOf(book, sheetName) {
  const sheet = book.getWorksheet(sheetName);
  if (!sheet) throw new Error(`Tab "${sheetName}" tidak ditemukan`);
  let header = null;
  const rows = [];
  sheet.eachRow((row) => {
    // row.values berlubang untuk sel kosong; Array.from mengisinya dengan undefined supaya map tidak melewatinya.
    const values = Array.from(row.values).slice(1).map((v) => (v instanceof Date || typeof v === 'number' ? v : clean(v)));
    if (!header) {
      if (values.some((v) => /^nama$/i.test(String(v)))) header = values.map((v) => String(v ?? '').replace(/\s+/g, ' ').trim().toUpperCase());
      return;
    }
    const record = Object.fromEntries(header.map((h, i) => [h, values[i]]));
    if (!record.NAMA || /^nama$/i.test(String(record.NAMA))) return;
    rows.push(record);
  });
  return rows;
}

async function readBook(path) {
  const book = new ExcelJS.Workbook();
  await book.xlsx.readFile(path);
  return book;
}

function latestPerPerson(rows, schoolKey = 'ASAL SEKOLAH') {
  const people = new Map();
  for (const row of rows) {
    const id = `${key(row.NAMA)}|${key(row[schoolKey])}`;
    const end = toDate(row['SELESAI MAGANG']);
    const current = people.get(id);
    if (!current || (end ?? '') > (toDate(current['SELESAI MAGANG']) ?? '')) people.set(id, row);
  }
  return [...people.values()];
}

const yes = (value) => {
  const text = key(value);
  if (['1', 'sudah', 'ya', 'ada'].includes(text)) return true;
  if (['0', 'belum', 'tidak'].includes(text)) return false;
  return null;
};
const isCampus = (name) => /universitas|institut|politeknik|sekolah tinggi|akademi/i.test(name);
const phoneOf = (value) => clean(value).replace(/[^\d+]/g, '') || null;

async function main() {
  const dtechPath = arg('--dtech');
  const bmiPath = arg('--bmi');
  if (!dtechPath || !bmiPath) throw new Error('Pakai: node scripts/impor-sheet-pkl.js --dtech <xlsx> --bmi <xlsx> [--terapkan]');
  const [dtech, bmi] = await Promise.all([readBook(dtechPath), readBook(bmiPath)]);

  const running = (row) => (toDate(row['SELESAI MAGANG']) ?? '') >= TODAY;
  const dtechRows = latestPerPerson(rowsOf(dtech, 'PKL Berjalan 2026 (new)')).filter(running);
  const bmiRows = latestPerPerson(rowsOf(bmi, 'PKL Aktif')).filter(running);
  const bmiNames = new Set(bmiRows.map((r) => key(r.NAMA)));

  const dataDiri = new Map(rowsOf(dtech, 'DATA DIRI PKL DTECH').map((r) => [key(r.NAMA), r]));
  const bpjs = new Map(rowsOf(dtech, 'Data PKL').filter((r) => clean(r.BPJS)).map((r) => [key(r.NAMA), clean(r.BPJS)]));
  const statement = new Map(rowsOf(dtech, 'Copy of Data PKL').map((r) => [key(r.NAMA), yes(r['SURAT PERNYATAAN'])]));

  // Satu daftar peserta: baris BMI dari tab BMI didahulukan, lalu baris tab DTECH yang belum ada.
  const people = new Map();
  for (const r of bmiRows) {
    people.set(key(r.NAMA), {
      perusahaan: 'bmi', nama: clean(r.NAMA), sekolah: clean(r['ASAL SEKOLAH']), mulai: toDate(r['MULAI MAGANG']), selesai: toDate(r['SELESAI MAGANG']),
      area: clean(r['AREA WORKSHOP']), divisi: clean(r.DIVISI), pic: clean(r['PENANGGUNG JAWAB']) || null,
      statusBpjs: clean(r.BPJS) || null, suratPernyataan: yes(r.PERNYATAAN), jurusan: null,
    });
  }
  for (const r of dtechRows) {
    const existing = people.get(key(r.NAMA));
    const fromDtech = {
      perusahaan: key(r.KETERRANGAN) === 'bmi' || bmiNames.has(key(r.NAMA)) ? 'bmi' : 'dtech',
      nama: clean(r.NAMA), sekolah: clean(r['ASAL SEKOLAH']), mulai: toDate(r['MULAI MAGANG']), selesai: toDate(r['SELESAI MAGANG']),
      area: clean(r['AREA WORKSHOP']), divisi: clean(r.DIVISI), pic: clean(r.PIC) || null, jurusan: clean(r.JURUSAN) || null,
      statusBpjs: bpjs.get(key(r.NAMA)) ?? null, suratPernyataan: statement.get(key(r.NAMA)) ?? null, kampus: key(r.KETERRANGAN) === 'kampus',
    };
    if (existing) {
      for (const [field, value] of Object.entries(fromDtech)) if ((existing[field] === null || existing[field] === '') && value) existing[field] = value;
    } else {
      people.set(key(r.NAMA), fromDtech);
    }
  }
  for (const person of people.values()) {
    // Nama divisi mengikuti daftar divisi klien (2026-11-20); nama pengawas dalam kurung menjadi PIC bila PIC kosong.
    if (person.divisi) {
      person.pic ??= supervisorOf(person.divisi);
      person.divisi = canonicalDivisionName(person.divisi, person.perusahaan);
    }
    if (person.area) person.area = properCase(person.area);
    const diri = dataDiri.get(key(person.nama));
    person.diri = diri ? {
      nik: clean(diri.NIK) || null, namaKtp: clean(diri['NAMA (SESUAI KTP/KK)']) || null, tanggalLahir: toDate(diri['TANGGAL LAHIR']),
      phone: phoneOf(diri['NOMOR HP']), email: clean(diri.EMAIL).toLowerCase() || null,
      bankName: clean(diri.BANK) || null, noRekening: clean(diri['NO REKENING']).replace(/\s/g, '') || null, namaPemilikRekening: clean(diri['A.N']) || null,
    } : null;
  }

  const list = [...people.values()];
  const invalid = list.filter((p) => !p.mulai || !p.selesai || !p.divisi || !p.sekolah);
  const usable = list.filter((p) => !invalid.includes(p));
  const count = (fn) => usable.filter(fn).length;
  console.log(JSON.stringify({
    mode: APPLY ? 'terapkan' : 'uji (tanpa menulis)', hariIni: TODAY, pesertaBerjalan: list.length, dilewatiDataTakLengkap: invalid.length,
    perPerusahaan: { dtech: count((p) => p.perusahaan === 'dtech'), bmi: count((p) => p.perusahaan === 'bmi') },
    belumMulai: count((p) => p.mulai > TODAY), denganDataDiri: count((p) => p.diri), denganNik: count((p) => p.diri?.nik), denganEmail: count((p) => p.diri?.email),
    denganJurusan: count((p) => p.jurusan), denganPic: count((p) => p.pic), denganBpjs: count((p) => p.statusBpjs), denganSuratPernyataan: count((p) => p.suratPernyataan !== null),
    divisi: new Set(usable.map((p) => `${p.perusahaan}:${key(p.divisi)}`)).size, sekolah: new Set(usable.map((p) => key(p.sekolah))).size,
  }, null, 2));
  if (!APPLY) return;

  const companies = Object.fromEntries((await prisma.company.findMany()).map((c) => [c.kode, c]));
  const created = { peserta: 0, dilewatiSudahAda: 0, divisi: 0, workshop: 0, sekolah: 0, jurusan: 0 };
  for (const p of usable) {
    await runWithCompany(companies[p.perusahaan].id, () => prisma.$transaction(async (tx) => {
      let division = await tx.division.findFirst({ where: { name: { equals: p.divisi, mode: 'insensitive' } } });
      if (!division) { division = await tx.division.create({ data: { name: p.divisi } }); created.divisi += 1; }
      let workshop = null;
      if (p.area) {
        workshop = await tx.workshop.findFirst({ where: { divisionId: division.id, name: { equals: p.area, mode: 'insensitive' } } });
        if (!workshop) { workshop = await tx.workshop.create({ data: { divisionId: division.id, name: p.area } }); created.workshop += 1; }
      }
      let school = await tx.school.findFirst({ where: { name: { equals: p.sekolah, mode: 'insensitive' }, deletedAt: null } });
      if (!school) {
        school = await tx.school.create({ data: { name: p.sekolah, type: p.kampus || isCampus(p.sekolah) ? 'universitas' : 'smk' } });
        created.sekolah += 1;
      }
      let major = null;
      if (p.jurusan) {
        major = await tx.major.findFirst({ where: { name: { equals: p.jurusan, mode: 'insensitive' } } });
        if (!major) { major = await tx.major.create({ data: { name: p.jurusan } }); created.jurusan += 1; }
      }
      const exists = await tx.participant.findFirst({
        where: { nama: { equals: p.nama, mode: 'insensitive' }, schoolId: school.id, tanggalMasuk: new Date(`${p.mulai}T00:00:00Z`), deletedAt: null },
      });
      if (exists) { created.dilewatiSudahAda += 1; return; }
      const d = p.diri ?? {};
      const minor = d.tanggalLahir ? Number(TODAY.slice(0, 4)) - Number(d.tanggalLahir.slice(0, 4)) - (TODAY.slice(5) < d.tanggalLahir.slice(5) ? 1 : 0) < 18 : false;
      const participant = await tx.participant.create({
        data: {
          kodePeserta: await nextDocumentNumber(tx, 'PKL'), nama: p.nama, schoolId: school.id, majorId: major?.id ?? null,
          tanggalMasuk: new Date(`${p.mulai}T00:00:00Z`), tanggalSelesai: new Date(`${p.selesai}T00:00:00Z`), divisionId: division.id, workshopId: workshop?.id ?? null,
          status: p.mulai <= TODAY ? 'aktif' : 'siap_mulai', isMinor: minor,
          email: d.email ?? null, phone: d.phone ?? null, tanggalLahir: d.tanggalLahir ? new Date(`${d.tanggalLahir}T00:00:00Z`) : null,
          bankName: d.bankName ?? null, noRekening: d.noRekening ? encrypt(d.noRekening) : null, namaPemilikRekening: d.namaPemilikRekening ?? null,
          nik: d.nik ? encrypt(d.nik) : null, namaKtp: d.namaKtp ?? null,
          statusBpjs: p.statusBpjs, suratPernyataan: p.suratPernyataan, pic: p.pic, importedAt: new Date(),
        },
      });
      await tx.auditLog.create({
        data: { entity: 'participants', entityId: participant.id, action: 'import', newValue: { sumber: 'sheet klien', perusahaan: p.perusahaan, kodePeserta: participant.kodePeserta } },
      });
      created.peserta += 1;
    }));
  }
  console.log(JSON.stringify({ hasil: created }, null, 2));
}

main()
  .catch((error) => { console.error(error.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
