<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import ChevronLeft from '@carbon/icons/es/chevron--left/20';
import ChevronRight from '@carbon/icons/es/chevron--right/20';
import { getParticipantActivity } from '../../api/attendance';
import { getStudentActivity } from '../../api/my';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { formatDate, formatDateTime, formatNumber, formatPeriod } from '../../lib/format';
import { endingLine, letterTypeLabels, nurturingCategoryLabels, nurturingResultLabels, statusLabel } from '../../lib/status';
import { today } from '../../lib/today';
import { useFilePreviewStore } from '../../stores/file-preview';
import { buttonClasses } from '../../components/button-classes';

// Aktivitas satu peserta (DESIGN.md bagian 5): absensi, izin, worktime/lost time, dan penilaian per bulan, dibaca langsung
// dari DBIS saat dibuka dan tidak disimpan. Dipakai akun instansi (Monitoring siswa, lewat endpoint siswanya sendiri) dan staf
// (Rekap absensi, rute absensi-detail). Bulan dipilih lewat query ?bulan=YYYY-MM.
const route = useRoute();
const router = useRouter();
const page = ref({ state: 'loading', data: null, message: '' });
const fromRecap = route.name === 'absensi-detail';
const listRoute = fromRecap ? 'absensi' : 'monitoring-siswa';

async function load() {
  page.value = { ...page.value, state: 'loading' };
  try {
    page.value = { state: 'ready', data: await (fromRecap ? getParticipantActivity : getStudentActivity)(route.params.id, route.query.bulan || undefined), message: '' };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', data: page.value.data, message: error.message };
  }
}
const selectedDate = ref(null);
const selectedTile = ref(null);
watch(() => [route.params.id, route.query.bulan], () => {
  selectedDate.value = null;
  selectedTile.value = null;
  load();
}, { immediate: true });

// Surat tentang siswa yang sudah dikirim ke instansi (perpanjangan, keterangan PKL, pengembalian), dibuka di pratinjau.
const filePreview = useFilePreviewStore();
const data = computed(() => page.value.data);
const student = computed(() => data.value?.student);
const ended = computed(() => ['dikembalikan', 'mengundurkan_diri'].includes(student.value?.status));
const placement = computed(() => [student.value?.division.name, student.value?.workshop?.name].filter(Boolean).join(', '));

const monthName = (month) => new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`));
const monthOptions = computed(() => (data.value?.months ?? []).map((m) => ({ value: m, label: monthName(m) })).reverse());
const monthIndex = computed(() => data.value?.months.indexOf(data.value.bulan) ?? -1);
const goMonth = (bulan) => router.push({ query: { ...route.query, bulan } });
const stepMonth = (step) => goMonth(data.value.months[monthIndex.value + step]);

// Ringkasan angka; lost time ditulis dalam jam dan menit.
function duration(minutes) {
  if (!minutes) return '0 menit';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} jam` : '', m ? `${m} menit` : ''].filter(Boolean).join(' ');
}
const tiles = computed(() => {
  const s = data.value?.summary;
  if (!s) return [];
  return [
    { key: 'kehadiran', label: 'Kehadiran', value: s.persentaseKehadiran === null ? '–' : `${s.persentaseKehadiran}%`, hint: `${s.hadir + s.terlambat + s.pulangAwal} dari ${s.hariKerja} hari kerja`, tone: 'text-teks' },
    { key: 'hadir', label: 'Hadir tepat waktu', value: formatNumber(s.hadir), hint: 'hari', tone: 'text-sukses' },
    { key: 'telat', label: 'Terlambat, pulang awal', value: formatNumber(s.terlambat + s.pulangAwal), hint: `${s.terlambat} terlambat, ${s.pulangAwal} pulang awal`, tone: 'text-warn' },
    { key: 'izin', label: 'Izin, sakit, kegiatan', value: formatNumber(s.izin + s.sakit + s.kegiatanSekolah + s.cuti), hint: `${s.izin} izin, ${s.sakit} sakit, ${s.kegiatanSekolah} kegiatan sekolah`, tone: 'text-info' },
    { key: 'alfa', label: 'Alfa', value: formatNumber(s.alfa), hint: 'hari tanpa keterangan', tone: 'text-bahaya' },
    { key: 'worktime', label: 'Worktime', value: duration(s.totalMenit), hint: `${duration(s.worktimeMenit)} terjadwal − ${duration(s.lostTimeMenit)} lost time`, tone: 'text-teks' },
  ];
});

// Kalender bulan terpilih, minggu dimulai Senin. Hari tanpa catatan: akhir pekan, di luar periode, atau belum terjadi.
const TONE_CELL = {
  hadir: 'bg-sukses-latar text-sukses', terlambat: 'bg-warn-latar text-warn', pulang_awal: 'bg-warn-latar text-warn', alfa: 'bg-bahaya-latar text-bahaya',
  kegiatan_sekolah: 'bg-info-latar text-info',
  izin: 'bg-info-latar text-info', sakit: 'bg-info-latar text-info', cuti: 'bg-info-latar text-info',
};
const SHORT = { hadir: 'Hadir', terlambat: 'Telat', pulang_awal: 'Pulang', alfa: 'Alfa', izin: 'Izin', sakit: 'Sakit', kegiatan_sekolah: 'Sekolah', cuti: 'Cuti' };
const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const longDate = (date) => new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
const clock = (value) => (value ? value.replace(':', '.') : '–');
const weeks = computed(() => {
  if (!data.value) return [];
  const byDate = new Map((data.value.attendance ?? []).map((a) => [a.tanggal, a]));
  const [y, m] = data.value.bulan.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: lead }, () => null);
  const now = today();
  for (let d = 1; d <= days; d += 1) {
    const date = `${data.value.bulan}-${String(d).padStart(2, '0')}`;
    const record = byDate.get(date);
    // Minggu libur; Sabtu hari kerja 5 jam (workflow bagian 10).
    const weekend = (lead + d - 1) % 7 === 6;
    const outside = date < student.value.tanggalMasuk || date > student.value.tanggalSelesai;
    let note = '';
    if (!record) note = weekend ? 'Libur' : outside ? 'Di luar periode PKL' : date > now ? 'Belum berjalan' : 'Tidak ada catatan';
    cells.push({ date, day: d, record, weekend, muted: !record, isToday: date === now, note });
  }
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
});
const cellLabel = (c) => {
  if (!c.record) return `${longDate(c.date)}: ${c.note}`;
  const r = c.record;
  const times = r.jamMasuk ? `, masuk ${clock(r.jamMasuk)}, pulang ${clock(r.jamPulang)}` : '';
  return `${longDate(c.date)}: ${statusLabel(r.status)}${times}`;
};

// Rincian harian hanya untuk tanggal yang ditekan. Pilihan dilepas saat bulan atau siswa berganti, lihat watcher di atas.
// Hasil tekanan bisa berada di bawah batas modal, jadi dibawa ke layar: kartu rekap menandai tanggal, sehingga yang dibawa
// kalendernya; tanggal membuka rincian, sehingga yang dibawa kartu Absensi harian.
const calendarCard = ref(null);
const dayCard = ref(null);
watch([selectedDate, selectedTile], async ([date, tile]) => {
  if (!date && !tile) return;
  await nextTick();
  (tile ? calendarCard : dayCard).value?.scrollIntoView?.({ block: 'nearest' });
});
function pickDate(date) {
  selectedTile.value = null;
  selectedDate.value = selectedDate.value === date ? null : date;
}
function pickTile(key) {
  selectedDate.value = null;
  selectedTile.value = selectedTile.value === key ? null : key;
}
// Kartu rekap membuka hari yang dihitungnya, dengan status yang sama seperti rekap dari API, jadi jumlahnya selalu cocok.
const hasStatus = (...statuses) => (a) => statuses.includes(a.status);
const TILE_DAYS = {
  kehadiran: { title: 'Hari masuk', match: hasStatus('hadir', 'terlambat', 'pulang_awal') },
  hadir: { title: 'Hadir tepat waktu', match: hasStatus('hadir') },
  telat: { title: 'Terlambat, pulang awal', match: hasStatus('terlambat', 'pulang_awal') },
  izin: { title: 'Izin, sakit, kegiatan', match: hasStatus('izin', 'sakit', 'kegiatan_sekolah', 'cuti') },
  alfa: { title: 'Alfa', match: hasStatus('alfa') },
  worktime: { title: 'Lost time', match: (a) => a.lostTimeMenit > 0 },
};
const selectedList = computed(() => {
  const tile = TILE_DAYS[selectedTile.value];
  if (!tile) return null;
  return { title: tile.title, days: (data.value?.attendance ?? []).filter(tile.match).reverse() };
});
const markedDates = computed(() => new Set(selectedList.value?.days.map((a) => a.tanggal)));
const isPressed = (c) => selectedDate.value === c.date || markedDates.value.has(c.date);
const selected = computed(() => weeks.value.flat().find((c) => c?.date === selectedDate.value) ?? null);
const selectedDetail = computed(() => {
  const r = selected.value?.record;
  if (!r) return [];
  return [
    { label: 'Masuk', value: clock(r.jamMasuk) },
    { label: 'Pulang', value: clock(r.jamPulang) },
    { label: 'Lost time', value: r.lostTimeMenit ? duration(r.lostTimeMenit) : '–' },
  ];
});

const leaves = computed(() => [...(data.value?.leaves ?? [])].sort((a, b) => b.mulai.localeCompare(a.mulai)));
const leaveDates = (l) => (l.mulai === l.selesai ? formatDate(l.mulai) : formatPeriod(l.mulai, l.selesai));
const LEAVE_STATUS = { diajukan: 'Menunggu persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak' };

const evaluations = computed(() => data.value?.scores?.evaluations ?? []);
const latest = computed(() => evaluations.value.at(-1));
const average = (e) => Math.round(e.aspek.reduce((sum, a) => sum + a.nilai, 0) / e.aspek.length);
</script>

<template>
  <StateMessage
    v-if="page.state === 'loading' && !data"
    kind="loading"
    message="Mengambil data siswa dari DBIS…"
  />
  <StateMessage
    v-else-if="page.state === 'missing'"
    kind="empty"
    message="Siswa tidak ditemukan. Hanya siswa instansi Anda yang sedang atau sudah PKL yang bisa dibuka."
  >
    <RouterLink
      :to="{ name: listRoute }"
      :class="buttonClasses('secondary')"
    >
      Kembali ke daftar
    </RouterLink>
  </StateMessage>
  <StateMessage
    v-else-if="page.state === 'error' && !data"
    kind="error"
    :message="page.message || 'Data siswa tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
  >
    <BaseButton
      variant="secondary"
      @click="load"
    >
      Coba lagi
    </BaseButton>
  </StateMessage>

  <div
    v-else-if="data"
    class="flex flex-col gap-4 lg:gap-6"
  >
    <!-- Identitas dan periode siswa (data E-PKL). -->
    <section
      aria-labelledby="nama-siswa"
      class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-5 md:p-6 lg:flex-row lg:items-end lg:justify-between"
    >
      <div class="flex flex-col gap-1">
        <div class="flex flex-wrap items-center gap-3">
          <h2
            id="nama-siswa"
            class="text-2xl font-semibold"
          >
            {{ student.nama }}
          </h2>
          <StatusChip :value="student.status" />
        </div>
        <p class="font-mono text-sm text-teks-lembut">
          {{ student.kodePeserta }}
        </p>
        <p class="mt-2 text-base text-teks">
          {{ placement }} · <span class="tabular-nums">{{ formatPeriod(student.tanggalMasuk, student.tanggalSelesai) }}</span>
        </p>
      </div>
      <div class="flex w-full flex-col gap-1.5 lg:w-80">
        <!-- Siswa yang berhenti lebih awal menyebut caranya dan tanggalnya (2026-11-12); hari ke- berhenti di tanggal itu. -->
        <span
          v-if="ended"
          class="flex flex-col text-sm"
        >
          <span class="text-bahaya">{{ endingLine(student.status, student.berakhir, formatDate) }}</span>
          <span class="tabular-nums text-teks-lembut">Hari ke-{{ data.progress.hariKe }} dari {{ data.progress.totalHari }}</span>
        </span>
        <span
          v-else
          class="text-sm tabular-nums text-teks-lembut"
        >
          {{ student.status === 'selesai' ? 'PKL selesai' : `Hari ke-${data.progress.hariKe} dari ${data.progress.totalHari}` }}
        </span>
        <div
          class="h-2 overflow-hidden rounded-full bg-permukaan-2"
          aria-hidden="true"
        >
          <div
            class="h-full rounded-full"
            :class="student.status === 'selesai' ? 'bg-sukses' : ended ? 'bg-bahaya' : 'bg-tautan'"
            :style="{ width: `${Math.round((data.progress.hariKe / data.progress.totalHari) * 100)}%` }"
          />
        </div>
      </div>
    </section>

    <!-- Pemilih bulan dan sumber data. -->
    <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <div class="flex items-center gap-2">
        <button
          type="button"
          class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2 disabled:opacity-40"
          :disabled="monthIndex <= 0"
          aria-label="Bulan sebelumnya"
          @click="stepMonth(-1)"
        >
          <AppIcon :icon="ChevronLeft" />
        </button>
        <SelectInput
          id="pilih-bulan"
          :model-value="data.bulan"
          :options="monthOptions"
          aria-label="Bulan"
          class="w-48"
          @update:model-value="goMonth"
        />
        <button
          type="button"
          class="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-garis-kuat bg-permukaan text-teks hover:bg-permukaan-2 disabled:opacity-40"
          :disabled="monthIndex >= data.months.length - 1"
          aria-label="Bulan berikutnya"
          @click="stepMonth(1)"
        >
          <AppIcon :icon="ChevronRight" />
        </button>
      </div>
      <p
        class="text-sm text-teks-lembut"
        aria-live="polite"
      >
        <template v-if="page.state === 'loading'">
          Mengambil data dari DBIS…
        </template>
        <template v-else-if="data.available">
          Sumber: DBIS, diambil {{ formatDateTime(data.fetchedAt) }}. Data ini tidak disimpan di E-PKL.
        </template>
      </p>
    </div>

    <InlineAlert
      v-if="page.state === 'error'"
      tone="bahaya"
    >
      {{ page.message }}
      <BaseButton
        variant="secondary"
        class="mt-3"
        @click="load"
      >
        Coba lagi
      </BaseButton>
    </InlineAlert>

    <InlineAlert
      v-if="!data.available"
      tone="info"
      title="Data absensi belum tersambung ke DBIS"
    >
      Absensi, izin, lost time, dan penilaian siswa dicatat di DBIS. Data itu tampil di sini setelah E-PKL tersambung ke DBIS.
      Untuk sementara, hubungi HRD bila perlu rekap kehadiran.
    </InlineAlert>

    <template v-else>
      <!-- Rekap bulan terpilih. -->
      <section aria-labelledby="judul-rekap">
        <h2
          id="judul-rekap"
          class="sr-only"
        >
          Rekap {{ monthName(data.bulan) }}
        </h2>
        <ul class="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <li
            v-for="t in tiles"
            :key="t.key"
          >
            <button
              type="button"
              class="flex size-full cursor-pointer flex-col gap-1 rounded-lg border bg-permukaan p-4 text-left transition-colors duration-150"
              :class="selectedTile === t.key ? 'border-tautan ring-1 ring-tautan' : 'border-garis hover:border-garis-kuat'"
              :aria-pressed="selectedTile === t.key ? 'true' : 'false'"
              @click="pickTile(t.key)"
            >
              <span class="text-sm text-teks-lembut">{{ t.label }}</span>
              <span
                class="text-2xl font-semibold tabular-nums"
                :class="t.tone"
              >{{ t.value }}</span>
              <span class="text-sm text-teks-samar">{{ t.hint }}</span>
            </button>
          </li>
        </ul>
      </section>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
          <!-- Kalender kehadiran: warna dan singkatan bersama-sama, tidak hanya warna. -->
          <section
            ref="calendarCard"
            aria-labelledby="judul-kalender"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-garis px-4 py-3 md:px-6">
              <h2
                id="judul-kalender"
                class="text-lg font-semibold"
              >
                Kalender kehadiran
              </h2>
              <span class="text-sm text-teks-lembut">{{ monthName(data.bulan) }}</span>
            </div>
            <div class="p-2 md:p-4">
              <table class="w-full table-fixed border-separate border-spacing-1">
                <caption class="sr-only">
                  Kehadiran {{ student.nama }} bulan {{ monthName(data.bulan) }}
                </caption>
                <thead>
                  <tr>
                    <th
                      v-for="w in weekdays"
                      :key="w"
                      scope="col"
                      class="pb-1 text-xs font-medium text-teks-lembut"
                    >
                      {{ w }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="(week, i) in weeks"
                    :key="i"
                  >
                    <td
                      v-for="(c, j) in week"
                      :key="j"
                      class="p-0 align-top"
                    >
                      <button
                        v-if="c"
                        type="button"
                        class="block h-14 w-full cursor-pointer rounded-md p-1 text-left transition-shadow duration-150 hover:ring-2 hover:ring-inset hover:ring-garis-kuat md:h-16 md:p-1.5"
                        :class="[
                          c.record ? TONE_CELL[c.record.status] : c.weekend ? 'bg-permukaan-2/60 text-teks-samar' : 'text-teks-samar',
                          isPressed(c) ? 'ring-[3px] ring-inset ring-teks hover:ring-teks' : c.isToday ? 'ring-2 ring-inset ring-tautan' : '',
                        ]"
                        :aria-pressed="isPressed(c) ? 'true' : 'false'"
                        @click="pickDate(c.date)"
                      >
                        <span class="sr-only">{{ cellLabel(c) }}</span>
                        <span
                          aria-hidden="true"
                          class="flex h-full flex-col justify-between"
                        >
                          <span class="text-sm tabular-nums">{{ c.day }}</span>
                          <span
                            v-if="c.record"
                            class="truncate text-xs font-semibold"
                          >{{ SHORT[c.record.status] }}</span>
                        </span>
                      </button>
                    </td>
                  </tr>
                </tbody>
              </table>
              <ul
                class="mt-3 flex flex-wrap gap-x-4 gap-y-2 px-1 text-sm text-teks-lembut"
                aria-label="Keterangan warna"
              >
                <li
                  v-for="(label, key) in { hadir: 'Hadir', terlambat: 'Terlambat, pulang awal', izin: 'Izin, sakit, kegiatan sekolah', alfa: 'Alfa' }"
                  :key="key"
                  class="flex items-center gap-2"
                >
                  <span
                    class="size-3 rounded-sm border border-current"
                    :class="TONE_CELL[key]"
                    aria-hidden="true"
                  />
                  {{ label }}
                </li>
                <li class="flex items-center gap-2">
                  <span
                    class="size-3 rounded-sm border border-garis-kuat bg-permukaan-2"
                    aria-hidden="true"
                  />
                  Libur
                </li>
              </ul>
            </div>
          </section>

          <!-- Rincian hari yang ditekan di kalender atau kartu rekap, karena kalender sudah menunjukkan status semua hari. -->
          <section
            ref="dayCard"
            aria-labelledby="judul-absensi"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="judul-absensi"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Absensi harian
            </h2>
            <div aria-live="polite">
              <div
                v-if="selected"
                class="flex flex-col gap-3 px-4 py-4 md:px-6"
              >
                <div class="flex flex-wrap items-center gap-3">
                  <p class="text-base font-medium text-teks">
                    {{ longDate(selected.date) }}
                  </p>
                  <StatusChip
                    v-if="selected.record"
                    :value="selected.record.status"
                  />
                </div>
                <dl
                  v-if="selected.record"
                  class="grid grid-cols-3 gap-4"
                >
                  <div
                    v-for="item in selectedDetail"
                    :key="item.label"
                  >
                    <dt class="text-sm text-teks-lembut">
                      {{ item.label }}
                    </dt>
                    <dd class="text-base tabular-nums text-teks">
                      {{ item.value }}
                    </dd>
                  </div>
                </dl>
                <p
                  v-else
                  class="text-base text-teks-lembut"
                >
                  {{ selected.note }}
                </p>
              </div>
              <template v-else-if="selectedList">
                <p class="px-4 py-3 text-base font-medium text-teks md:px-6">
                  {{ selectedList.title }}: {{ selectedList.days.length }} hari
                </p>
                <p
                  v-if="!selectedList.days.length"
                  class="px-4 pb-4 text-base text-teks-lembut md:px-6"
                >
                  Tidak ada hari dalam kategori ini di bulan ini.
                </p>
                <div
                  v-else
                  class="max-h-[28rem] overflow-y-auto"
                >
                  <table class="w-full text-sm">
                    <thead class="sticky top-0 bg-permukaan-2 text-left text-teks-lembut">
                      <tr>
                        <th
                          scope="col"
                          class="px-4 py-2 font-medium md:px-6"
                        >
                          Tanggal
                        </th>
                        <th
                          scope="col"
                          class="px-2 py-2 font-medium"
                        >
                          Status
                        </th>
                        <th
                          scope="col"
                          class="px-2 py-2 font-medium max-sm:hidden"
                        >
                          Masuk
                        </th>
                        <th
                          scope="col"
                          class="px-2 py-2 font-medium max-sm:hidden"
                        >
                          Pulang
                        </th>
                        <th
                          scope="col"
                          class="px-4 py-2 text-right font-medium md:px-6"
                        >
                          Lost time
                        </th>
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-garis">
                      <tr
                        v-for="a in selectedList.days"
                        :key="a.tanggal"
                      >
                        <td class="px-4 py-2.5 md:px-6">
                          {{ longDate(a.tanggal) }}
                          <span class="block tabular-nums text-teks-lembut sm:hidden">{{ a.jamMasuk ? `${clock(a.jamMasuk)}–${clock(a.jamPulang)}` : '' }}</span>
                        </td>
                        <td class="px-2 py-2.5">
                          <StatusChip :value="a.status" />
                        </td>
                        <td class="px-2 py-2.5 tabular-nums max-sm:hidden">
                          {{ clock(a.jamMasuk) }}
                        </td>
                        <td class="px-2 py-2.5 tabular-nums max-sm:hidden">
                          {{ clock(a.jamPulang) }}
                        </td>
                        <td
                          class="px-4 py-2.5 text-right tabular-nums md:px-6"
                          :class="a.lostTimeMenit ? 'text-teks' : 'text-teks-samar'"
                        >
                          {{ a.lostTimeMenit ? duration(a.lostTimeMenit) : '–' }}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </template>
              <p
                v-else
                class="px-4 py-4 text-base text-teks-lembut md:px-6"
              >
                {{ data.attendance.length ? 'Tekan tanggal di kalender atau kartu rekap di atas untuk melihat rinciannya.' : 'Belum ada catatan absensi di bulan ini.' }}
              </p>
            </div>
          </section>
        </div>

        <div class="flex min-w-0 flex-col gap-4 lg:gap-6">
          <!-- Penilaian berkala dan nilai akhir. -->
          <section
            aria-labelledby="judul-nilai"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="judul-nilai"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Penilaian
            </h2>
            <div class="flex flex-col gap-5 px-4 py-4 md:px-6">
              <div class="flex items-baseline justify-between gap-4 rounded-md bg-permukaan-2 px-4 py-3">
                <span class="text-sm text-teks-lembut">Nilai akhir</span>
                <span
                  v-if="data.nilaiAkhir"
                  class="text-3xl font-semibold tabular-nums text-teks"
                >{{ data.nilaiAkhir.nilai }}</span>
                <span
                  v-else
                  class="text-right text-sm text-teks-lembut"
                >Keluar setelah Divisi menilai dan HRD memverifikasi</span>
              </div>
              <p
                v-if="!latest"
                class="text-base text-teks-lembut"
              >
                Belum ada penilaian berkala dari pembimbing di DBIS.
              </p>
              <template v-else>
                <div class="flex flex-col gap-3">
                  <p class="text-sm text-teks-lembut">
                    Penilaian berkala terakhir (DBIS): <span class="font-medium text-teks">{{ latest.periode }}</span>, {{ formatDate(latest.tanggal) }}
                  </p>
                  <ul class="flex flex-col gap-3">
                    <li
                      v-for="a in latest.aspek"
                      :key="a.nama"
                      class="flex flex-col gap-1"
                    >
                      <span class="flex justify-between gap-2 text-sm">
                        <span class="text-teks">{{ a.nama }}</span>
                        <span class="font-semibold tabular-nums">{{ a.nilai }}</span>
                      </span>
                      <span
                        class="h-1.5 overflow-hidden rounded-full bg-permukaan-2"
                        aria-hidden="true"
                      >
                        <span
                          class="block h-full rounded-full bg-tautan"
                          :style="{ width: `${a.nilai}%` }"
                        />
                      </span>
                    </li>
                  </ul>
                </div>
                <table
                  v-if="evaluations.length > 1"
                  class="w-full text-sm"
                >
                  <caption class="pb-2 text-left text-sm text-teks-lembut">
                    Rata-rata per penilaian
                  </caption>
                  <tbody class="divide-y divide-garis">
                    <tr
                      v-for="e in [...evaluations].reverse()"
                      :key="e.periode"
                    >
                      <th
                        scope="row"
                        class="py-2 text-left font-normal text-teks"
                      >
                        {{ e.periode }} <span class="text-teks-lembut">· {{ formatDate(e.tanggal) }}</span>
                      </th>
                      <td class="py-2 text-right font-semibold tabular-nums">
                        {{ average(e) }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </template>
            </div>
          </section>

          <!-- Izin dan sakit selama periode yang diambil. -->
          <section
            aria-labelledby="judul-izin"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h2
              id="judul-izin"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Izin dan sakit
            </h2>
            <p
              v-if="!leaves.length"
              class="px-4 py-4 text-base text-teks-lembut md:px-6"
            >
              Tidak ada izin, sakit, atau cuti di bulan ini.
            </p>
            <ul
              v-else
              class="divide-y divide-garis"
            >
              <li
                v-for="l in leaves"
                :key="l.id"
                class="flex items-start justify-between gap-3 px-4 py-3 md:px-6"
              >
                <span class="flex min-w-0 flex-col gap-0.5">
                  <span class="text-sm font-medium tabular-nums text-teks">{{ leaveDates(l) }}</span>
                  <span class="text-sm text-teks-lembut">{{ l.alasan }}</span>
                  <span
                    class="text-xs"
                    :class="l.status === 'diajukan' ? 'text-warn' : l.status === 'ditolak' ? 'text-bahaya' : 'text-teks-samar'"
                  >{{ LEAVE_STATUS[l.status] ?? l.status }}</span>
                </span>
                <StatusChip :value="l.jenis" />
              </li>
            </ul>
          </section>
        </div>
      </div>
    </template>

    <!-- Riwayat nurturing yang sudah selesai (review klien butir 6). Hanya ada di respons untuk instansi. Panggilan yang masih
         dijadwalkan sengaja tidak tampil (keputusan pengguna 2026-11-12); kalimat kosongnya menyebut batasan ini. -->
    <section
      v-if="data.nurturing"
      aria-labelledby="judul-nurturing"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <h2
        id="judul-nurturing"
        class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
      >
        Nurturing
      </h2>
      <p
        v-if="!data.nurturing.length"
        class="px-4 py-4 text-base text-teks-lembut md:px-6"
      >
        Belum ada hasil nurturing untuk siswa ini. Yang tampil di sini hanya nurturing yang sudah selesai: tanggal panggilan, kategori, hasil, dan catatan HRD.
      </p>
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="n in data.nurturing"
          :key="n.id"
          class="flex flex-col gap-1 px-4 py-3 md:px-6"
        >
          <span class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span class="text-sm font-medium tabular-nums text-teks">{{ formatDate(n.tanggal) }}</span>
            <span class="text-sm text-teks-lembut">{{ nurturingCategoryLabels[n.kategori] }}</span>
            <span class="text-sm font-semibold text-teks">{{ nurturingResultLabels[n.hasil] }}</span>
          </span>
          <span class="whitespace-pre-line text-base text-teks">{{ n.catatan }}</span>
        </li>
      </ul>
    </section>

    <!-- Hanya ada di respons untuk instansi. -->
    <section
      v-if="data.surat"
      aria-labelledby="judul-surat-siswa"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <h2
        id="judul-surat-siswa"
        class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
      >
        Surat
      </h2>
      <p
        v-if="!data.surat.length"
        class="px-4 py-4 text-base text-teks-lembut md:px-6"
      >
        Belum ada surat untuk siswa ini. Surat perpanjangan, keterangan PKL, atau pengembalian tampil di sini setelah dikirim HRD.
      </p>
      <ul
        v-else
        class="divide-y divide-garis"
      >
        <li
          v-for="s in data.surat"
          :key="s.id"
          class="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between md:px-6"
        >
          <span class="flex flex-col gap-0.5">
            <span class="text-base font-medium text-teks">{{ letterTypeLabels[s.type] ?? s.type }}</span>
            <span class="text-sm tabular-nums text-teks-lembut">{{ s.nomor }}, {{ formatDate(s.tanggal) }}</span>
          </span>
          <BaseButton
            variant="secondary"
            compact
            class="self-start sm:self-auto"
            @click="filePreview.openFile(s.file)"
          >
            Lihat surat
          </BaseButton>
        </li>
      </ul>
    </section>
  </div>
</template>
