<script setup>
import { reactive, ref } from 'vue';
import { approveExtension, listExtensions, rejectExtension } from '../../api/extensions';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import { formatDate, formatDateTime } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { useUrlList } from '../../lib/use-url-list';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

const auth = useAuthStore();
const toast = useToastStore();
const isDivisi = auth.hasRole('divisi');
// Tahap yang menunggu peran ini: Divisi menyetujui yang Diajukan, HRD menyetujui yang sudah Disetujui Divisi.
const waitingFor = isDivisi ? 'diajukan' : 'disetujui_divisi';

const { filters, perPage, pageSizes, setPerPage, hasFilter, list, pageCount, offset, load, apply, clear } = useUrlList(
  ({ status, page, limit }) => listExtensions({ status: status === 'semua' ? undefined : status || waitingFor, page, limit, sort: '-createdAt' }),
  { params: { status: 'status' } },
);
const statusOptions = [
  { value: '', label: `Menunggu persetujuan ${isDivisi ? 'Divisi' : 'HRD'}` },
  { value: 'semua', label: 'Semua status' },
  ...['diajukan', 'disetujui_divisi', 'disetujui', 'ditolak'].map((v) => ({ value: v, label: statusLabel(v) })),
];

const actionError = ref('');
// Surat perpanjangan yang tertahan (sekolah tanpa email kontak) perlu ditindak HRD, jadi pesannya tetap di halaman.
const letterNotice = ref('');
const busy = ref(null);
async function approve(ext) {
  actionError.value = '';
  letterNotice.value = '';
  busy.value = ext.id;
  try {
    const { data, message } = await approveExtension(ext.id);
    if (data?.suratTertunda) letterNotice.value = message;
    else toast.success(message);
    await load();
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = null;
  }
}

const rejectDialog = ref(false);
const rej = reactive({ ext: null, alasan: '', saving: false, error: '' });
function openReject(ext) {
  Object.assign(rej, { ext, alasan: '', saving: false, error: '' });
  rejectDialog.value = true;
}
async function saveReject() {
  rej.saving = true;
  rej.error = '';
  try {
    await rejectExtension(rej.ext.id, rej.alasan);
    toast.success('Perpanjangan ditolak.');
    rejectDialog.value = false;
    await load();
  } catch (error) {
    rej.error = error.details?.[0]?.message ?? error.message;
  } finally {
    rej.saving = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>
    <InlineAlert
      v-if="letterNotice"
      tone="warn"
    >
      {{ letterNotice }}
      <RouterLink
        :to="{ name: 'surat' }"
        class="ml-1 font-medium underline underline-offset-2"
      >Buka menu Surat</RouterLink>
    </InlineAlert>

    <section
      aria-label="Pengajuan perpanjangan"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        :include-all="false"
        label="Tampilkan perpanjangan"
        class="border-b border-garis"
        @update:model-value="apply({ status: $event })"
      />
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat pengajuan perpanjangan…"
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
        :message="hasFilter ? 'Tidak ada pengajuan perpanjangan dengan status ini.' : `Tidak ada perpanjangan yang menunggu persetujuan ${isDivisi ? 'Divisi.' : 'HRD. Perpanjangan diajukan dari detail peserta di PKL Berjalan.'}`"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clear"
        >
          Kembali ke yang menunggu persetujuan
        </BaseButton>
      </StateMessage>
      <template v-else>
        <ul class="divide-y divide-garis">
          <li
            v-for="(ext, i) in list.items"
            :key="ext.id"
            class="relative flex flex-col gap-3 pr-4 pl-12 py-4 md:pr-6 md:pl-16"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar md:left-6"
              aria-hidden="true"
            >{{ offset + i + 1 }}</span>
            <div class="flex flex-wrap items-center gap-3">
              <StatusChip :value="ext.status" />
              <span class="font-medium text-teks">{{ ext.participant.nama }}</span>
              <span class="font-mono text-sm text-teks-lembut whitespace-nowrap">{{ ext.participant.kodePeserta }}</span>
            </div>
            <dl class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]">
              <dt class="text-teks-lembut">
                Penempatan
              </dt>
              <dd class="text-teks">
                {{ [ext.participant.division.name, ext.participant.workshop?.name].filter(Boolean).join(', ') }}, {{ ext.participant.school.name }}
              </dd>
              <dt class="text-teks-lembut">
                Tanggal selesai
              </dt>
              <dd class="tabular-nums text-teks">
                {{ formatDate(ext.tanggalSelesaiLama) }} menjadi <strong class="font-semibold">{{ formatDate(ext.tanggalSelesaiBaru) }}</strong>
              </dd>
              <dt class="text-teks-lembut">
                Alasan
              </dt>
              <dd class="max-w-prose text-teks">
                {{ ext.alasan }}
              </dd>
              <template v-if="ext.divisiApprovedAt">
                <dt class="text-teks-lembut">
                  Disetujui Divisi
                </dt>
                <dd class="tabular-nums text-teks">
                  {{ formatDateTime(ext.divisiApprovedAt) }}
                </dd>
              </template>
              <template v-if="ext.rejectReason">
                <dt class="text-teks-lembut">
                  Alasan ditolak
                </dt>
                <dd class="text-teks">
                  {{ ext.rejectReason }}
                </dd>
              </template>
            </dl>
            <div
              v-if="ext.status === waitingFor"
              class="flex flex-col gap-2 sm:flex-row"
            >
              <BaseButton
                variant="secondary"
                :loading="busy === ext.id"
                loading-text="Menyimpan…"
                :aria-label="`Setujui perpanjangan ${ext.participant.nama}`"
                @click="approve(ext)"
              >
                Setujui
              </BaseButton>
              <BaseButton
                variant="danger-soft"
                :aria-label="`Tolak perpanjangan ${ext.participant.nama}`"
                @click="openReject(ext)"
              >
                Tolak
              </BaseButton>
            </div>
          </li>
        </ul>
        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="perPage"
          :page-sizes="pageSizes"
          :total="list.total"
          noun="pengajuan"
          @go="apply({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="rejectDialog"
      title="Tolak perpanjangan"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveReject"
      >
        <p class="text-base text-teks">
          Perpanjangan {{ rej.ext?.participant.nama }} ditolak dan tanggal selesai tidak berubah.
        </p>
        <BaseField
          v-slot="field"
          label="Alasan penolakan"
          :error="rej.error"
        >
          <TextArea
            :id="field.id"
            v-model="rej.alasan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="rejectDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            variant="danger"
            :loading="rej.saving"
            loading-text="Menyimpan…"
          >
            Tolak perpanjangan
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
