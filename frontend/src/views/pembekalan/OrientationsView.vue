<script setup>
import { onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { dbisStatus, downloadDbisExport, importDbisCsv } from '../../api/dbis';
import { createOrientation, listOrientations } from '../../api/orientations';
import DetailOutlet from '../../components/DetailOutlet.vue';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import PageIntro from '../../components/PageIntro.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateLong } from '../../lib/format';
import { useUrlList } from '../../lib/use-url-list';
import { useToastStore } from '../../stores/toast';

const router = useRouter();
const toast = useToastStore();
const { filters, list, pageCount, offset, load, apply } = useUrlList(
  ({ waktu, page, limit }) => listOrientations({ waktu: waktu || 'mendatang', page, limit }),
  { params: { waktu: 'waktu' } },
);

const dialog = ref(false);
const form = reactive({ tanggal: '', waktu: '08:00', lokasi: '', kontakHrd: '', catatan: '' });
const errors = ref({});
const formError = ref('');
const saving = ref(false);
function openCreate() {
  Object.assign(form, { tanggal: '', waktu: '08:00', lokasi: '', kontakHrd: '', catatan: '' });
  errors.value = {};
  formError.value = '';
  dialog.value = true;
}
async function save() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const session = await createOrientation({ ...form, catatan: form.catatan || undefined });
    toast.success('Sesi pembekalan dibuat. Undang peserta yang datanya sudah lengkap.');
    dialog.value = false;
    router.push({ name: 'pembekalan-detail', params: { id: session.id } });
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}

// Panel DBIS: mode adapter; ekspor/impor CSV hanya relevan di mode manual.
const dbis = ref(null);
onMounted(async () => {
  try {
    dbis.value = await dbisStatus();
  } catch {
    dbis.value = null;
  }
});
const modeText = {
  mock: 'Mode uji coba (mock): akun DBIS dianggap aktif saat peserta hadir pembekalan. Tidak ada data yang dikirim ke DBIS sungguhan.',
  manual: 'Mode manual: daftarkan peserta di DBIS dari file ekspor, lalu impor file status aktivasi dari DBIS.',
  api: 'Mode API: akun didaftarkan otomatis ke DBIS.',
};
const dbisError = ref('');
const importResult = ref(null);
const importing = ref(false);
const exporting = ref(false);
async function exportCsv() {
  dbisError.value = '';
  exporting.value = true;
  try {
    await downloadDbisExport();
  } catch (error) {
    dbisError.value = error.message;
  } finally {
    exporting.value = false;
  }
}
async function onImport(event) {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  dbisError.value = '';
  importResult.value = null;
  importing.value = true;
  try {
    const { data, message } = await importDbisCsv(file);
    importResult.value = data;
    toast.success(message);
  } catch (error) {
    dbisError.value = error.details?.[0]?.message ?? error.message;
  } finally {
    importing.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <PageIntro description="Sesi pembekalan di kantor HRD. Undang peserta berstatus Data Lengkap, lalu catat kehadirannya; peserta yang hadir dan aktif di DBIS menjadi Siap Mulai.">
      <BaseButton @click="openCreate">
        Buat sesi pembekalan
      </BaseButton>
    </PageIntro>

    <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
      <section
        aria-label="Sesi pembekalan"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <StatusTabs
          :model-value="filters.waktu"
          :options="[{ value: '', label: 'Sesi mendatang' }, { value: 'lewat', label: 'Sudah lewat' }]"
          :include-all="false"
          label="Tampilkan sesi"
          class="border-b border-garis"
          @update:model-value="apply({ waktu: $event })"
        />
        <StateMessage
          v-if="list.state === 'loading'"
          kind="loading"
          message="Memuat sesi pembekalan…"
        />
        <StateMessage
          v-else-if="list.state === 'error'"
          kind="error"
          message="Daftar tidak dapat dimuat. Periksa koneksi lalu coba lagi."
        >
          <BaseButton
            variant="secondary"
            @click="load"
          >
            Coba lagi
          </BaseButton>
        </StateMessage>
        <StateMessage
          v-else-if="!list.items.length"
          kind="empty"
          :message="filters.waktu === 'lewat' ? 'Belum ada sesi pembekalan yang sudah lewat.' : 'Belum ada sesi pembekalan terjadwal. Buat sesi lalu undang peserta berstatus Data Lengkap.'"
        />
        <template v-else>
          <ul class="divide-y divide-garis">
            <li
              v-for="(s, i) in list.items"
              :key="s.id"
            >
              <RouterLink
                :to="{ name: 'pembekalan-detail', params: { id: s.id } }"
                class="relative flex flex-col gap-1 pr-4 pl-12 py-3 hover:bg-permukaan-2 md:flex-row md:items-center md:gap-4 md:pr-6 md:pl-16"
              >
                <span
                  class="absolute left-4 top-3 text-sm tabular-nums text-teks-samar md:left-6"
                  aria-hidden="true"
                >{{ offset + i + 1 }}</span>
                <span class="flex-1">
                  <span class="block font-medium text-primer">{{ formatDateLong(s.tanggal) }}, {{ s.waktu }} WIB</span>
                  <span class="block text-sm text-teks-lembut">{{ s.lokasi }}</span>
                </span>
                <span class="text-sm tabular-nums text-teks-lembut">
                  {{ s.peserta.total }} diundang<template v-if="s.peserta.hadir || s.peserta.tidakHadir">, {{ s.peserta.hadir }} hadir, {{ s.peserta.tidakHadir }} tidak hadir</template>
                </span>
              </RouterLink>
            </li>
          </ul>
          <ListPager
            :page="filters.page"
            :page-count="pageCount"
            :total="list.total"
            noun="sesi"
            @go="apply({ page: $event })"
          />
        </template>
      </section>

      <section
        v-if="dbis"
        aria-labelledby="judul-dbis"
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
      >
        <h2
          id="judul-dbis"
          class="text-lg font-semibold"
        >
          Aktivasi akun DBIS
        </h2>
        <p class="max-w-prose text-base text-teks-lembut">
          {{ modeText[dbis.mode] }}
        </p>
        <InlineAlert
          v-if="dbisError"
          tone="bahaya"
        >
          {{ dbisError }}
        </InlineAlert>
        <div
          v-if="dbis.mode === 'manual'"
          class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center"
        >
          <BaseButton
            variant="secondary"
            :loading="exporting"
            loading-text="Menyiapkan file…"
            @click="exportCsv"
          >
            Unduh CSV peserta untuk DBIS
          </BaseButton>
          <input
            id="impor-dbis"
            type="file"
            accept=".csv,text/csv"
            class="sr-only"
            @change="onImport"
          >
          <label
            for="impor-dbis"
            class="inline-flex h-11 cursor-pointer items-center justify-center rounded-md border border-garis-kuat bg-permukaan px-4 text-sm font-medium text-primer transition-colors duration-150 hover:bg-primer-lembut"
            :class="importing ? 'pointer-events-none opacity-60' : ''"
          >
            {{ importing ? 'Mengimpor…' : 'Impor status aktivasi (CSV)' }}
          </label>
          <p class="text-sm text-teks-samar sm:basis-full">
            File impor berisi kolom email dan status (aktif atau belum).
          </p>
        </div>
        <InlineAlert
          v-if="importResult"
          :tone="importResult.tidakDitemukan.length || importResult.tidakValid.length ? 'warn' : 'sukses'"
          title="Hasil impor"
        >
          <p>{{ importResult.diperbarui }} status diperbarui.</p>
          <p
            v-for="row in importResult.tidakDitemukan"
            :key="`n${row.baris}`"
            class="break-all"
          >
            Baris {{ row.baris }}: {{ row.email }} tidak cocok dengan email peserta mana pun.
          </p>
          <p
            v-for="row in importResult.tidakValid"
            :key="`v${row.baris}`"
            class="break-all"
          >
            Baris {{ row.baris }}: {{ row.email }}, {{ row.alasan }}
          </p>
        </InlineAlert>
      </section>
    </div>

    <BaseDialog
      v-model:open="dialog"
      title="Buat sesi pembekalan"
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
        <div class="grid gap-4 md:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Tanggal"
            :error="errors.tanggal"
          >
            <TextInput
              :id="field.id"
              v-model="form.tanggal"
              type="date"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <BaseField
            v-slot="field"
            label="Jam mulai (WIB)"
            :error="errors.waktu"
          >
            <TextInput
              :id="field.id"
              v-model="form.waktu"
              type="time"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Lokasi"
          :error="errors.lokasi"
        >
          <TextInput
            :id="field.id"
            v-model="form.lokasi"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Kontak HRD"
          hint="Nama dan nomor yang bisa dihubungi peserta."
          :error="errors.kontakHrd"
        >
          <TextInput
            :id="field.id"
            v-model="form.kontakHrd"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Catatan untuk peserta"
          optional
          :error="errors.catatan"
        >
          <TextArea
            :id="field.id"
            v-model="form.catatan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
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
            Buat sesi
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
    <DetailOutlet
      list="pembekalan"
      @closed="load"
    />
  </div>
</template>
