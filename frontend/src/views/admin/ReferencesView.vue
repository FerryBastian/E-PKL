<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import * as references from '../../api/references';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { useToastStore } from '../../stores/toast';

const toast = useToastStore();
const showInactive = ref(false);
const divisions = ref({ state: 'loading', items: [] });
const majors = ref({ state: 'loading', items: [] });

async function loadInto(target, fetcher) {
  target.value = { ...target.value, state: 'loading' };
  try {
    target.value = { state: 'ready', items: (await fetcher({ includeInactive: showInactive.value ? 'true' : undefined })).items };
  } catch {
    target.value = { state: 'error', items: [] };
  }
}
const loadDivisions = () => loadInto(divisions, references.listDivisions);
const loadMajors = () => loadInto(majors, references.listMajors);
const loadAll = () => Promise.all([loadDivisions(), loadMajors()]);
onMounted(loadAll);

// Satu dialog untuk tambah dan ubah divisi, workshop, dan jurusan.
const kinds = {
  division: { noun: 'divisi', create: references.createDivision, update: references.updateDivision, reload: loadDivisions },
  workshop: { noun: 'workshop', create: references.createWorkshop, update: references.updateWorkshop, reload: loadDivisions },
  major: { noun: 'jurusan', create: references.createMajor, update: references.updateMajor, reload: loadMajors },
};
const dialog = ref(false);
const form = reactive({ kind: 'division', id: null, divisionId: null, divisionName: '', name: '', isActive: true, deskripsi: '', kegiatan: '' });
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const title = computed(() => {
  const { noun } = kinds[form.kind];
  if (form.id) return `Ubah ${noun}`;
  return form.kind === 'workshop' ? `Tambah workshop di ${form.divisionName}` : `Tambah ${noun}`;
});

function open(kind, item = null, division = null) {
  Object.assign(form, {
    kind, id: item?.id ?? null, divisionId: division?.id ?? null, divisionName: division?.name ?? '', name: item?.name ?? '', isActive: item?.isActive ?? true,
    deskripsi: item?.deskripsi ?? '', kegiatan: item?.kegiatan ?? '',
  });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
}

async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  const kind = kinds[form.kind];
  // Deskripsi divisi dan kegiatan workshop tampil di beranda publik.
  const extra = { division: { deskripsi: form.deskripsi }, workshop: { kegiatan: form.kegiatan }, major: {} }[form.kind];
  try {
    if (form.id) await kind.update(form.id, { name: form.name, isActive: form.isActive, ...extra });
    else await kind.create(form.kind === 'workshop' ? { divisionId: form.divisionId, name: form.name, ...extra } : { name: form.name, ...extra });
    toast.success(form.id ? `${form.name} disimpan.` : `${form.name} ditambahkan.`);
    dialog.value = false;
    await kind.reload();
  } catch (e) {
    const fields = Object.fromEntries((e.details ?? []).map((d) => [d.field === 'body' ? 'name' : d.field, d.message]));
    if (Object.keys(fields).length) errors.value = fields;
    else formError.value = e.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <label class="flex h-11 items-center gap-3 self-start text-base text-teks">
      <input
        v-model="showInactive"
        type="checkbox"
        class="size-4 rounded-sm accent-primer"
        @change="loadAll"
      >
      Tampilkan data nonaktif
    </label>

    <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-2">
      <section
        aria-labelledby="judul-divisi"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
          <h2
            id="judul-divisi"
            class="text-lg font-semibold"
          >
            Divisi dan workshop
          </h2>
          <BaseButton
            class="max-sm:w-full"
            @click="open('division')"
          >
            Tambah divisi
          </BaseButton>
        </div>
        <StateMessage
          v-if="divisions.state === 'loading'"
          kind="loading"
          message="Memuat daftar divisi…"
        />
        <StateMessage
          v-else-if="divisions.state === 'error'"
          kind="error"
          message="Daftar divisi tidak dapat dimuat. Periksa koneksi lalu coba lagi."
        >
          <BaseButton
            variant="secondary"
            @click="loadDivisions"
          >
            Coba lagi
          </BaseButton>
        </StateMessage>
        <StateMessage
          v-else-if="!divisions.items.length"
          kind="empty"
          message="Belum ada divisi. Tambahkan divisi yang menerima peserta PKL, lalu workshop di dalamnya."
        />
        <ul
          v-else
          class="divide-y divide-garis"
        >
          <li
            v-for="(division, i) in divisions.items"
            :key="division.id"
            class="relative pr-4 pl-12 py-4 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar md:left-6"
              aria-hidden="true"
            >{{ i + 1 }}</span>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex min-w-0 flex-col">
                <span class="flex items-center gap-2">
                  <span class="font-medium text-teks">{{ division.name }}</span>
                  <StatusChip
                    v-if="!division.isActive"
                    value="nonaktif"
                  />
                </span>
                <span
                  class="text-sm"
                  :class="division.deskripsi ? 'text-teks-lembut' : 'text-teks-samar'"
                >{{ division.deskripsi || 'Deskripsi untuk beranda publik belum diisi.' }}</span>
              </div>
              <div class="flex gap-2">
                <BaseButton
                  v-if="division.isActive"
                  variant="text"
                  compact
                  @click="open('workshop', null, division)"
                >
                  Tambah workshop
                </BaseButton>
                <BaseButton
                  variant="secondary"
                  compact
                  @click="open('division', division)"
                >
                  Ubah
                </BaseButton>
              </div>
            </div>
            <p
              v-if="!division.workshops.length"
              class="mt-2 text-sm text-teks-lembut"
            >
              Belum ada workshop.
            </p>
            <ul
              v-else
              class="mt-2 flex flex-col gap-1 border-l-2 border-garis pl-4"
            >
              <li
                v-for="workshop in division.workshops"
                :key="workshop.id"
                class="flex items-center justify-between gap-2"
              >
                <span class="flex flex-wrap items-center gap-x-2 text-sm text-teks">
                  {{ workshop.name }}
                  <StatusChip
                    v-if="!workshop.isActive"
                    value="nonaktif"
                  />
                  <span class="text-teks-samar">{{ workshop.kegiatan ? `${workshop.kegiatan.split('\n').filter((k) => k.trim()).length} kegiatan` : 'kegiatan belum diisi' }}</span>
                </span>
                <BaseButton
                  variant="text"
                  compact
                  :aria-label="`Ubah workshop ${workshop.name}`"
                  @click="open('workshop', workshop, division)"
                >
                  Ubah
                </BaseButton>
              </li>
            </ul>
          </li>
        </ul>
      </section>

      <section
        aria-labelledby="judul-jurusan"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
          <h2
            id="judul-jurusan"
            class="text-lg font-semibold"
          >
            Jurusan
          </h2>
          <BaseButton
            class="max-sm:w-full"
            @click="open('major')"
          >
            Tambah jurusan
          </BaseButton>
        </div>
        <StateMessage
          v-if="majors.state === 'loading'"
          kind="loading"
          message="Memuat daftar jurusan…"
        />
        <StateMessage
          v-else-if="majors.state === 'error'"
          kind="error"
          message="Daftar jurusan tidak dapat dimuat. Periksa koneksi lalu coba lagi."
        >
          <BaseButton
            variant="secondary"
            @click="loadMajors"
          >
            Coba lagi
          </BaseButton>
        </StateMessage>
        <StateMessage
          v-else-if="!majors.items.length"
          kind="empty"
          message="Belum ada jurusan. Jurusan dipakai saat Divisi mengajukan kebutuhan dan saat siswa mendaftar."
        />
        <ul
          v-else
          class="divide-y divide-garis"
        >
          <li
            v-for="(major, i) in majors.items"
            :key="major.id"
            class="relative flex items-center justify-between gap-2 pr-4 pl-12 py-2 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-2 text-sm tabular-nums text-teks-samar md:left-6"
              aria-hidden="true"
            >{{ i + 1 }}</span>
            <span class="flex items-center gap-2 text-teks">
              {{ major.name }}
              <StatusChip
                v-if="!major.isActive"
                value="nonaktif"
              />
            </span>
            <BaseButton
              variant="text"
              compact
              :aria-label="`Ubah jurusan ${major.name}`"
              @click="open('major', major)"
            >
              Ubah
            </BaseButton>
          </li>
        </ul>
      </section>
    </div>

    <BaseDialog
      v-model:open="dialog"
      :title="title"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="save"
      >
        <InlineAlert
          v-if="formError"
          tone="bahaya"
        >
          {{ formError }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          :label="`Nama ${kinds[form.kind].noun}`"
          :error="errors.name"
        >
          <TextInput
            :id="field.id"
            v-model="form.name"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-if="form.kind === 'division'"
          v-slot="field"
          label="Deskripsi untuk beranda publik"
          optional
          hint="Satu atau dua kalimat tentang pekerjaan divisi ini. Tampil untuk siswa dan sekolah."
          :error="errors.deskripsi"
        >
          <TextArea
            :id="field.id"
            v-model="form.deskripsi"
            :rows="3"
            maxlength="500"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-if="form.kind === 'workshop'"
          v-slot="field"
          label="Kegiatan harian peserta"
          optional
          hint="Satu kegiatan per baris. Tampil di beranda publik dan detail lowongan."
          :error="errors.kegiatan"
        >
          <TextArea
            :id="field.id"
            v-model="form.kegiatan"
            :rows="4"
            maxlength="1000"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <label
          v-if="form.id"
          class="flex min-h-11 items-center gap-3 text-base text-teks"
        >
          <input
            v-model="form.isActive"
            type="checkbox"
            class="size-4 rounded-sm accent-primer"
          >
          Aktif. Data nonaktif tidak muncul di pilihan formulir, tetapi data lama yang memakainya tetap tersimpan.
        </label>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="dialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="saving"
            loading-text="Menyimpan…"
          >
            {{ form.id ? 'Simpan' : `Tambah ${kinds[form.kind].noun}` }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
