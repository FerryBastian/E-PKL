<script setup>
import Identification from '@carbon/icons/es/identification/20';
import ListChecked from '@carbon/icons/es/list--checked/20';
import Table from '@carbon/icons/es/table/20';
import TaskApproved from '@carbon/icons/es/task--approved/20';
import { computed, onMounted, ref } from 'vue';
import { dashboardSummary } from '../../api/dashboard';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import SeatMeter from '../../components/SeatMeter.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { cardTones } from '../../lib/card-tones';
import { formatCutoffPeriod, formatDate, formatDateLong, formatMonth, formatNumber } from '../../lib/format';
import { applicantSteps, participantSteps, requestSteps } from '../../lib/status';

// Monitoring HRD (instruksi Fase 8): keadaan PKL secara keseluruhan, bukan antrean kerja. Beranda menjawab "apa yang harus
// saya kerjakan"; halaman ini menjawab "bagaimana keadaannya". Karena itu bentuknya sengaja lain dari Beranda: strip angka
// terang, bilah proporsi per tahap, tabel per divisi dan workshop, dan daftar Perlu perhatian yang hanya berisi angka dan
// tautan ke daftar tersaring (rinciannya ada di halaman daftar dan di Beranda).
const page = ref({ state: 'loading', data: null });
async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    page.value = { state: 'ready', data: await dashboardSummary() };
  } catch {
    page.value = { state: 'error', data: null };
  }
}
onMounted(load);

const s = computed(() => page.value.data);
const countOf = (rows, status) => rows.find((r) => r.status === status)?.total ?? 0;

// Peserta yang tahapnya tidak tampil di PKL Berjalan (hanya Siap Mulai dan Aktif) dibuka di Data Diri PKL, yang memuat semua status.
const pesertaTo = (status) => ({ name: ['aktif', 'siap_mulai'].includes(status) ? 'peserta' : 'peserta-data-diri', query: { status } });

// Empat kartu angka utama berkepala berwarna menurut makna status (warna.md bagian 3), sama dengan kepala kartu antrean Beranda
// (`cardTones`): info = sedang berjalan, warn = menunggu tindakan, netral = informasi saja. Warna hanya di kepala; angka tetap
// teks gelap di badan putih. Angka nol kembali netral supaya warna hanya muncul bila ada yang perlu dilihat. Percobaan sebelumnya
// ditolak pengguna 2026-11-14: garis atas dan angka berwarna, lalu empat sel berlatar warna yang menempel jadi satu bilah.
const strip = computed(() => {
  const d = s.value;
  const masuk = countOf(d.pelamar, 'pengajuan_masuk');
  const interview = countOf(d.pelamar, 'interview');
  const waiting = (value) => (value > 0 ? 'warn' : 'netral');
  return [
    { label: 'Peserta aktif', value: countOf(d.peserta, 'aktif'), hint: `${d.akanSelesai.total} selesai dalam ${d.akanSelesai.hari} hari`, to: pesertaTo('aktif'), tone: 'info', icon: Table },
    { label: 'Kuota tersisa', value: d.kuota.sisa, hint: `dari ${d.kuota.pengajuan} program PKL yang dibuka`, to: { name: 'kebutuhan', query: { status: 'dibuka' } }, tone: 'netral', icon: ListChecked },
    { label: 'Calon peserta PKL dalam proses', value: masuk + interview, hint: `${masuk} pengajuan masuk, ${interview} interview`, to: { name: 'seleksi', query: { status: 'pengajuan_masuk' } }, tone: waiting(masuk + interview), icon: TaskApproved },
    { label: 'Dokumen menunggu verifikasi', value: d.dokumen.menungguVerifikasi, hint: `${d.dokumen.ditolak} ditolak, menunggu unggah ulang`, to: { name: 'peserta', query: { dokumen: 'menunggu' } }, tone: waiting(d.dokumen.menungguVerifikasi), icon: Identification },
  ];
});

// Tiap alur satu kolom daftar (nama tahap di kiri, angka rata kanan) dari tahap awal sampai tuntas, tanpa persen, bilah, bentuk,
// atau blok berwarna. Empat percobaan sebelumnya (bilah bertumpuk, bilah per tahap, blok panah, deretan sel angka) dibuang
// karena terbaca janggal atau angkanya tidak sejajar antaralur (jumlah tahapnya beda), 2026-11-14.
// Jumlah "sedang berjalan" tidak menghitung tahap tuntas (Terpenuhi, Diterima, Selesai) yang menumpuk dari waktu ke waktu.
const flows = computed(() => {
  const d = s.value;
  const make = ({ title, noun, steps, active, done, rows, to, others }) => {
    const row = (key) => ({ key, label: steps.find((st) => st.key === key).label, total: countOf(rows, key), to: to(key) });
    const items = [...active, done].map(row);
    return {
      title, noun, items,
      running: items.filter((i) => i.key !== done).reduce((n, i) => n + i.total, 0),
      others: others.map((status) => ({ status, total: countOf(rows, status), to: to(status) })).filter((o) => o.total > 0),
    };
  };
  const toKebutuhan = (status) => ({ name: 'kebutuhan', query: { status } });
  const toSeleksi = (status) => ({ name: 'seleksi', query: { status } });
  return [
    make({ title: 'Kebutuhan PKL', noun: 'kebutuhan', steps: requestSteps, active: ['diajukan', 'disetujui', 'dibuka'], done: 'terpenuhi', rows: d.kebutuhan, to: toKebutuhan, others: ['draft', 'perlu_revisi', 'ditolak'] }),
    make({ title: 'Calon peserta PKL', noun: 'calon peserta PKL', steps: applicantSteps, active: ['pengajuan_masuk', 'interview'], done: 'diterima', rows: d.pelamar, to: toSeleksi, others: ['ditolak'] }),
    make({ title: 'Peserta', noun: 'peserta', steps: participantSteps, active: ['menunggu_data', 'data_lengkap', 'siap_mulai', 'aktif'], done: 'selesai', rows: d.peserta, to: pesertaTo, others: ['mengundurkan_diri', 'dikembalikan'] }),
  ];
});
// Tabel per divisi dan workshop: satu baris per penempatan (divisi dan workshop), semuanya berbentuk sama. Aturan sebelumnya
// (divisi satu workshop jadi satu baris, divisi banyak workshop dibuka dengan baris induk) terbaca tidak konsisten bagi
// pengguna, 2026-11-14. Baris satu divisi berdekatan (urutan divisi dari server), workshop terbanyak aktifnya lebih dulu.
const columns = computed(() => [
  { key: 'aktif', label: 'Aktif' },
  { key: 'siapMulai', label: 'Siap mulai' },
  { key: 'akanSelesai', label: `Selesai dalam ${s.value.akanSelesai.hari} hari` },
  { key: 'selesai', label: 'Sudah selesai' },
  { key: 'kursiSisa', label: 'Kuota tersisa' },
  { key: 'pelamar', label: 'Calon peserta PKL diproses' },
]);
const divisionTo = (id, area) => ({ name: 'peserta', query: { status: 'aktif', divisi: String(id), ...(area ? { area } : {}) } });
const UNIT_LIMIT = 10;
const showAllUnits = ref(false);
const allUnitRows = computed(() => s.value.perDivisi.flatMap((dv) => [...dv.workshops]
  .sort((a, b) => b.aktif - a.aktif || a.name.localeCompare(b.name, 'id'))
  .map((w) => ({
    key: `d${dv.id}w${w.id ?? 'x'}`,
    name: dv.name,
    sub: w.name,
    to: divisionTo(dv.id, w.id === null ? '' : w.name),
    values: columns.value.map((c) => ({ key: c.key, label: c.label, value: w[c.key] })),
  }))));
const unitHidden = computed(() => allUnitRows.value.length > UNIT_LIMIT);
const unitRows = computed(() => (showAllUnits.value ? allUnitRows.value : allUnitRows.value.slice(0, UNIT_LIMIT)));

// Kartu Perlu perhatian: angka dengan tautan ke daftar tersaring, dua kartu sebaris dengan jumlah baris yang berdekatan; yang
// mendesak (Pesan keluar gagal) di atas Absensi, Kelengkapan, dan Penilaian; kartu ganjil terakhir melebar penuh. Angka nol redup; pesan gagal merah hanya bila ada.
const attention = computed(() => {
  const d = s.value;
  const n = d.penilaian;
  const evaluation = (label, value, status) => ({ label, value, to: { name: 'penilaian', query: { status } } });
  return [
    {
      title: 'Tenggat',
      rows: [
        { label: `Selesai dalam ${d.akanSelesai.hari} hari`, value: d.akanSelesai.total, to: { name: 'peserta', query: { status: 'aktif', urut: 'tanggalSelesai' } } },
        { label: `MOU berakhir dalam ${d.mou.hari} hari`, value: d.mou.total, to: { name: 'sekolah', query: { mou: 'akan_berakhir' } } },
      ],
    },
    {
      title: 'Pesan keluar',
      rows: [
        { label: 'Gagal terkirim', value: d.notifikasi.gagal, to: { name: 'pesan-keluar', query: { status: 'failed' } }, danger: true },
        { label: 'Masih dalam antrean', value: d.notifikasi.tertunda, to: { name: 'pesan-keluar', query: { status: 'pending' } } },
      ],
    },
    {
      title: 'Absensi',
      rows: [
        { label: `Peserta di periode berjalan, ${formatCutoffPeriod(d.absensi.periodeBerjalan.periode, d.absensi.periodeBerjalan.dari, d.absensi.periodeBerjalan.sampai)}`, value: d.absensi.periodeBerjalan.peserta, to: { name: 'absensi', query: { periode: d.absensi.periodeBerjalan.periode } } },
        { label: 'Periode berakhir belum divalidasi', value: d.absensi.belumDivalidasi.total, to: { name: 'absensi' }, warn: true },
        d.absensi.terakhirDivalidasi
          ? { label: 'Rekap terakhir divalidasi', display: formatMonth(d.absensi.terakhirDivalidasi.periode), value: 1, to: { name: 'absensi', query: { periode: d.absensi.terakhirDivalidasi.periode } } }
          : { label: 'Rekap terakhir divalidasi', display: 'Belum pernah', value: 0, to: { name: 'absensi' } },
      ],
    },
    {
      title: 'Kelengkapan',
      rows: [
        // Tautan memakai saringan yang sama dengan angkanya (audit 2026-11-19: dulu daftar tujuannya lebih luas).
        { label: 'Instansi tanpa MOU aktif yang punya peserta', value: d.tanpaMou.total, to: { name: 'sekolah', query: { mou: 'tidak_aktif', peserta: 'berjalan' } } },
        { label: 'Belum mengunggah dokumen wajib', value: d.dokumen.belumUnggah, to: { name: 'peserta-data-diri', query: { dokumen: 'belum_unggah' } } },
        { label: 'Dokumen ditolak, menunggu unggah ulang', value: d.dokumen.ditolak, to: { name: 'peserta-data-diri', query: { dokumen: 'ditolak' } } },
      ],
    },
    {
      title: 'Penilaian dan sertifikat',
      rows: [
        evaluation('Belum dinilai Divisi', n.belum_dinilai, 'belum_dinilai'),
        evaluation('Menunggu verifikasi HRD', n.menunggu_verifikasi, 'menunggu_verifikasi'),
        evaluation('Perlu perbaikan', n.perlu_perbaikan, 'perlu_perbaikan'),
        evaluation('Sertifikat siap diunduh', n.siap_diunduh, 'siap_diunduh'),
      ],
    },
  ];
});
const numberClass = (row) => (!row.value ? 'text-teks-lembut' : row.danger ? 'font-semibold text-bahaya' : row.warn ? 'font-semibold text-warn' : 'font-semibold text-teks');

// Sisa hari dari tanggal ringkasan ke batas pendaftaran; 7 hari ke bawah ditandai warn.
const dayMs = 86400000;
const batasDays = (batas) => Math.round((Date.parse(batas) - Date.parse(s.value.tanggal)) / dayMs);
const batasText = (n) => (n < 0 ? `lewat ${-n} hari` : n === 0 ? 'hari ini' : `${n} hari lagi`);
const placement = (r) => [r.division.name, r.workshop?.name].filter(Boolean).join(', ');

const card = 'flex min-w-0 flex-col overflow-hidden rounded-lg border border-garis bg-permukaan';
const cardHead = 'px-4 py-4 md:px-6';
// Baris daftar di kartu: nama di kiri, angka rata kanan, tinggi sentuh 44px.
const rowLink = 'flex min-h-11 items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-permukaan-2 md:px-6';
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading' && !s"
      kind="loading"
      message="Memuat ringkasan monitoring…"
    />
    <StateMessage
      v-else-if="page.state === 'error'"
      kind="error"
      message="Ringkasan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
    >
      <BaseButton
        variant="secondary"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </StateMessage>

    <template v-else>
      <header class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2
            id="m-ringkasan"
            class="text-2xl font-bold text-teks"
          >
            Monitoring
          </h2>
          <p class="text-sm text-teks-lembut">
            Keadaan per {{ formatDateLong(s.tanggal) }}, dihitung langsung dari data.
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <RouterLink
            :to="{ name: 'beranda' }"
            :class="buttonClasses('text', { compact: true })"
          >
            Lihat yang perlu dikerjakan di Beranda
          </RouterLink>
          <BaseButton
            variant="secondary"
            :loading="page.state === 'loading'"
            loading-text="Memuat…"
            @click="load"
          >
            Muat ulang
          </BaseButton>
        </div>
      </header>

      <ul
        aria-label="Angka utama"
        class="grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-4"
      >
        <li
          v-for="item in strip"
          :key="item.label"
        >
          <RouterLink
            :to="item.to"
            class="flex h-full flex-col overflow-hidden rounded-lg border border-garis bg-permukaan transition-colors hover:border-garis-kuat"
          >
            <span
              data-kepala
              class="flex items-center gap-3 px-3 py-3 md:px-4"
              :class="cardTones[item.tone].head"
            >
              <span
                class="hidden size-10 shrink-0 items-center justify-center rounded-md bg-permukaan md:inline-flex"
                :class="cardTones[item.tone].text"
                aria-hidden="true"
              >
                <AppIcon :icon="item.icon" />
              </span>
              <span
                data-label
                class="text-sm font-semibold leading-snug text-teks"
              >{{ item.label }}</span>
            </span>
            <span
              data-badan
              class="flex flex-1 flex-col gap-1 px-3 py-3 md:px-4 md:py-4"
            >
              <span
                data-nilai
                class="text-3xl font-semibold tabular-nums text-teks md:text-4xl"
              >{{ formatNumber(item.value) }}</span>
              <span
                data-petunjuk
                class="text-sm text-teks-lembut max-md:hidden"
              >{{ item.hint }}</span>
            </span>
          </RouterLink>
        </li>
      </ul>

      <section
        aria-labelledby="m-proporsi"
        class="flex flex-col gap-4"
      >
        <div>
          <h2
            id="m-proporsi"
            class="text-xl font-bold text-teks"
          >
            Posisi tiap alur
          </h2>
          <p class="text-sm text-teks-lembut">
            Jumlah di tiap tahap, dari awal sampai selesai. Setiap baris membuka daftarnya.
          </p>
        </div>
        <div class="grid items-stretch gap-4 lg:gap-6 md:grid-cols-3">
          <div
            v-for="flow in flows"
            :key="flow.title"
            data-kartu
            :class="card"
          >
            <div :class="cardHead">
              <h3 class="text-lg font-semibold text-teks">
                {{ flow.title }}
              </h3>
              <p class="text-sm tabular-nums text-teks-lembut">
                {{ formatNumber(flow.running) }} {{ flow.noun }} sedang berjalan
              </p>
            </div>
            <ol
              :aria-label="`Jumlah ${flow.noun} per tahap`"
              class="divide-y divide-garis border-t border-garis"
            >
              <li
                v-for="item in flow.items"
                :key="item.key"
              >
                <RouterLink
                  :to="item.to"
                  :class="rowLink"
                >
                  <span class="text-teks">{{ item.label }}</span>
                  <span
                    class="tabular-nums"
                    :class="item.total ? 'font-semibold text-teks' : 'text-teks-lembut'"
                  >{{ formatNumber(item.total) }}</span>
                </RouterLink>
              </li>
            </ol>
            <div
              v-if="flow.others.length"
              data-cabang
              class="border-t border-garis"
            >
              <h4 class="px-4 pt-3 text-sm font-semibold text-teks-lembut md:px-6">
                Keadaan lain
              </h4>
              <ul class="divide-y divide-garis">
                <li
                  v-for="o in flow.others"
                  :key="o.status"
                >
                  <RouterLink
                    :to="o.to"
                    :class="rowLink"
                  >
                    <StatusChip :value="o.status" />
                    {{ ' ' }}
                    <span class="font-semibold tabular-nums text-teks">{{ formatNumber(o.total) }}</span>
                  </RouterLink>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="m-perhatian"
        class="flex flex-col gap-4"
      >
        <div>
          <h2
            id="m-perhatian"
            class="text-xl font-bold text-teks"
          >
            Perlu perhatian
          </h2>
          <p class="text-sm text-teks-lembut">
            Setiap angka membuka daftar yang sudah tersaring.
          </p>
        </div>
        <div class="grid items-stretch gap-4 lg:gap-6 xl:grid-cols-2 xl:[&>:last-child:nth-child(odd)]:col-span-2">
          <div
            v-for="group in attention"
            :key="group.title"
            data-kartu
            :class="card"
          >
            <div :class="cardHead">
              <h3 class="text-lg font-semibold text-teks">
                {{ group.title }}
              </h3>
            </div>
            <ul class="divide-y divide-garis border-t border-garis">
              <li
                v-for="row in group.rows"
                :key="row.label"
              >
                <RouterLink
                  :to="row.to"
                  :class="rowLink"
                >
                  <span class="text-teks">{{ row.label }}</span>
                  <span
                    data-angka
                    class="tabular-nums"
                    :class="numberClass(row)"
                  >{{ row.display ?? formatNumber(row.value) }}</span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="m-divisi"
        :class="card"
      >
        <div :class="cardHead">
          <h2
            id="m-divisi"
            class="text-lg font-semibold text-teks"
          >
            Per divisi dan workshop
          </h2>
          <p class="text-sm text-teks-lembut">
            Peserta menurut penempatan sekarang. Kuota tersisa dihitung dari program PKL yang dibuka; calon peserta PKL diproses adalah yang masih Pengajuan Masuk atau Interview.
          </p>
        </div>
        <p
          v-if="!unitRows.length"
          class="border-t border-garis px-4 py-6 text-sm text-teks-lembut md:px-6"
        >
          Belum ada peserta, program PKL dibuka, atau calon peserta PKL yang tercatat di divisi mana pun.
        </p>
        <template v-else>
          <div class="hidden border-t border-garis md:block">
            <table class="w-full text-left text-sm">
              <thead class="bg-permukaan-2 text-teks-lembut">
                <tr>
                  <th
                    scope="col"
                    class="px-6 py-2 font-medium"
                  >
                    Divisi dan workshop
                  </th>
                  <th
                    v-for="c in columns"
                    :key="c.key"
                    scope="col"
                    class="px-3 py-2 text-right font-medium last:pr-6"
                  >
                    {{ c.label }}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-garis">
                <tr
                  v-for="r in unitRows"
                  :key="r.key"
                >
                  <td class="py-1 pr-3 pl-6">
                    <RouterLink
                      :to="r.to"
                      class="inline-flex min-h-11 flex-col justify-center text-tautan hover:underline"
                    >
                      <span class="font-semibold">{{ r.name }}</span>
                      <span class="text-sm font-normal text-teks-lembut">{{ r.sub }}</span>
                    </RouterLink>
                  </td>
                  <td
                    v-for="v in r.values"
                    :key="v.key"
                    class="px-3 py-1 text-right tabular-nums last:pr-6"
                    :class="v.value ? 'font-semibold text-teks' : 'text-teks-samar'"
                  >
                    {{ formatNumber(v.value) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul
            data-divisi-hp
            class="divide-y divide-garis border-t border-garis md:hidden"
          >
            <li
              v-for="r in unitRows"
              :key="r.key"
              class="px-4 py-4"
            >
              <RouterLink
                :to="r.to"
                class="flex flex-col text-base text-tautan"
              >
                <span class="font-semibold">{{ r.name }}</span>
                <span class="text-sm font-normal text-teks-lembut">{{ r.sub }}</span>
              </RouterLink>
              <dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <div
                  v-for="v in r.values"
                  :key="v.key"
                  class="flex items-baseline justify-between gap-2"
                >
                  <dt class="text-teks-lembut">
                    {{ v.label }}
                  </dt>
                  <dd
                    class="tabular-nums"
                    :class="v.value ? 'font-semibold text-teks' : 'text-teks-samar'"
                  >
                    {{ formatNumber(v.value) }}
                  </dd>
                </div>
              </dl>
            </li>
          </ul>
          <div
            v-if="unitHidden"
            class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-garis px-4 py-3 md:px-6"
          >
            <span
              v-if="!showAllUnits"
              class="text-sm tabular-nums text-teks-samar"
            >{{ UNIT_LIMIT }} dari {{ formatNumber(allUnitRows.length) }} divisi dan workshop ditampilkan, peserta aktif terbanyak.</span>
            <button
              type="button"
              :class="['ml-auto', buttonClasses('text', { compact: true })]"
              @click="showAllUnits = !showAllUnits"
            >
              {{ showAllUnits ? `Tampilkan ${UNIT_LIMIT} teratas` : 'Tampilkan semua' }}
            </button>
          </div>
        </template>
      </section>

      <section
        aria-labelledby="m-kuota"
        :class="[card, 'overflow-hidden']"
      >
        <div :class="cardHead">
          <h2
            id="m-kuota"
            class="text-lg font-semibold text-teks"
          >
            Program PKL dibuka
          </h2>
          <p class="text-sm tabular-nums text-teks-lembut">
            {{ formatNumber(s.kuota.pengajuan) }} program PKL, kuota {{ formatNumber(s.kuota.jumlah) }} peserta: {{ formatNumber(s.kuota.terisi) }} terisi, {{ formatNumber(s.kuota.sisa) }} sisa.
          </p>
        </div>
        <p
          v-if="!s.kuota.items.length"
          class="border-t border-garis px-4 py-6 text-sm text-teks-lembut md:px-6"
        >
          Tidak ada kebutuhan berstatus Dibuka. Program PKL baru muncul di sini setelah HRD membuka kebutuhan yang disetujui.
        </p>
        <ul
          v-else
          class="divide-y divide-garis border-t border-garis"
        >
          <li
            v-for="(r, i) in s.kuota.items"
            :key="r.id"
          >
            <RouterLink
              :to="{ name: 'kebutuhan-detail', params: { id: r.id } }"
              class="relative grid gap-2 py-4 pr-4 pl-12 hover:bg-permukaan-2 md:grid-cols-[minmax(0,1fr)_15rem_13rem] md:items-center md:gap-6 md:pr-6 md:pl-16"
            >
              <span
                class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar md:left-6"
                aria-hidden="true"
              >{{ i + 1 }}</span>
              <span class="flex min-w-0 flex-col gap-0.5">
                <span class="text-base font-semibold text-tautan">{{ placement(r) }}</span>
                <span
                  v-if="r.nomor"
                  class="font-mono text-sm text-teks-lembut"
                >{{ r.nomor }}</span>
              </span>
              <span class="flex flex-col gap-1.5">
                <SeatMeter
                  :jumlah="r.jumlah"
                  :sisa="Math.max(0, r.jumlah - r.terisi)"
                />
                <span class="text-sm tabular-nums text-teks-lembut">{{ r.terisi }} dari {{ r.jumlah }} kuota terisi</span>
              </span>
              <span class="text-sm tabular-nums text-teks-lembut">
                Batas {{ formatDate(r.batasPendaftaran) }},
                <span
                  data-batas
                  :class="batasDays(r.batasPendaftaran) <= 7 ? 'font-semibold text-warn' : ''"
                >{{ batasText(batasDays(r.batasPendaftaran)) }}</span>
              </span>
            </RouterLink>
          </li>
        </ul>
        <div
          v-if="s.kuota.pengajuan > s.kuota.items.length"
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-garis px-4 py-3 md:px-6"
        >
          <span class="text-sm tabular-nums text-teks-samar">{{ s.kuota.items.length }} dari {{ formatNumber(s.kuota.pengajuan) }} ditampilkan, batas pendaftaran terdekat.</span>
          <RouterLink
            :to="{ name: 'kebutuhan', query: { status: 'dibuka' } }"
            :class="['ml-auto', buttonClasses('text', { compact: true })]"
          >
            Lihat semua kebutuhan dibuka
          </RouterLink>
        </div>
      </section>
    </template>
  </div>
</template>
