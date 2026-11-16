<script setup>
import { computed } from 'vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDate } from '../../lib/format';
import { audienceLabels } from '../../lib/status';

// Deskripsi satu kuota di panel samping Kebutuhan PKL (permintaan pengguna 2026-11-16): isi yang membedakan kuota satu
// dengan lainnya (tugas, yang dipelajari, persyaratan) dan data yang dipakai HRD saat memutuskan (jurusan, peserta yang
// dicari, batas pendaftaran, PIC, alasan). Satu kolom karena panelnya sempit. Riwayat dan tindakan tetap di modal Detail.
const props = defineProps({ request: { type: Object, required: true } });
const lines = (text) => (text ? text.split('\n').map((l) => l.trim()).filter(Boolean) : []);
const lists = computed(() => [
  { title: 'Tugas selama PKL', items: lines(props.request.tugas), empty: 'Belum diisi' },
  { title: 'Yang akan dipelajari', items: lines(props.request.kompetensi), empty: 'Tidak diisi' },
  { title: 'Persyaratan', items: lines(props.request.persyaratan), empty: 'Tidak ada' },
]);
const facts = computed(() => [
  { label: 'Jurusan', value: props.request.majors?.map((m) => m.name).join(', ') || 'Belum dipilih' },
  { label: 'Peserta yang dicari', value: audienceLabels[props.request.sasaran] ?? audienceLabels.semua },
  { label: 'Batas pendaftaran', value: props.request.batasPendaftaran ? formatDate(props.request.batasPendaftaran) : 'Ditetapkan HRD saat membuka kuota' },
  { label: 'PIC Divisi', value: props.request.pic?.name ?? '–' },
]);
</script>

<template>
  <div class="flex flex-col gap-5">
    <dl class="grid gap-3 text-sm">
      <div
        v-for="f in facts"
        :key="f.label"
        class="grid gap-0.5"
      >
        <dt class="text-teks-lembut">
          {{ f.label }}
        </dt>
        <dd class="text-teks">
          {{ f.value }}
        </dd>
      </div>
    </dl>
    <section
      v-for="l in lists"
      :key="l.title"
      class="flex flex-col gap-1.5 border-t border-garis pt-4"
    >
      <h3 class="text-sm font-semibold text-teks">
        {{ l.title }}
      </h3>
      <ul
        v-if="l.items.length"
        class="flex list-disc flex-col gap-1 pl-5 text-sm text-teks marker:text-tautan"
      >
        <li
          v-for="item in l.items"
          :key="item"
        >
          {{ item }}
        </li>
      </ul>
      <p
        v-else
        class="text-sm text-teks-lembut"
      >
        {{ l.empty }}
      </p>
    </section>
    <section
      v-if="request.alasan"
      class="flex flex-col gap-1.5 border-t border-garis pt-4"
    >
      <h3 class="text-sm font-semibold text-teks">
        Alasan pengajuan
      </h3>
      <p class="text-sm text-teks">
        {{ request.alasan }}
      </p>
    </section>
    <RouterLink
      :to="{ name: 'kebutuhan-detail', params: { id: request.id } }"
      :class="[buttonClasses('secondary', { compact: true }), 'self-start']"
    >
      Buka detail pengajuan
    </RouterLink>
  </div>
</template>
