<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listOutbox, retryNotification, sendTestEmail, sendTestWhatsapp } from '../../api/notifications';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import ListPager from '../../components/ListPager.vue';
import ListToolbar from '../../components/ListToolbar.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import StatusTabs from '../../components/StatusTabs.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime } from '../../lib/format';
import { PAGE_SIZES } from '../../lib/use-url-list';
import { statusLabel } from '../../lib/status';
import { useAuthStore } from '../../stores/auth';
import { useToastStore } from '../../stores/toast';

const statusValues = ['pending', 'sent', 'failed', 'ditahan'];
const statusOptions = statusValues.map((value) => ({ value, label: statusLabel(value) }));

const auth = useAuthStore();
const toast = useToastStore();
const route = useRoute();
const router = useRouter();

// Filter disimpan di query URL, jadi tautan dari beranda (?status=failed) dan tombol kembali tetap berfungsi.
const filters = computed(() => ({
  status: statusValues.includes(route.query.status) ? route.query.status : '',
  search: typeof route.query.cari === 'string' ? route.query.cari : '',
  page: Math.max(1, Number(route.query.halaman) || 1),
  // Baris per halaman (query `per`) sama dengan daftar lain; 20 bila tidak dipilih.
  perPage: PAGE_SIZES.includes(Number(route.query.per)) ? Number(route.query.per) : 20,
}));
const hasFilter = computed(() => Boolean(filters.value.status || filters.value.search));

const list = ref({ state: 'loading', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(list.value.total / filters.value.perPage)));
const actionError = ref('');
// Saklar MESSAGING_PAUSED di server (2026-11-18): uji coba dan kirim ulang tidak tersedia selama pengiriman dimatikan.
const paused = ref(Boolean(auth.user?.pengirimanDimatikan));
const retrying = ref(null);

async function load() {
  list.value = { ...list.value, state: 'loading' };
  try {
    const { items, meta } = await listOutbox({
      status: filters.value.status, search: filters.value.search, page: filters.value.page, limit: filters.value.perPage, sort: '-createdAt',
    });
    list.value = { state: 'ready', items, total: meta.total };
    paused.value = Boolean(meta.pengirimanDimatikan);
  } catch {
    list.value = { state: 'error', items: [], total: 0 };
  }
}
watch(filters, () => load(), { immediate: true });

function applyFilters(next) {
  const merged = { ...filters.value, ...next };
  router.push({
    query: {
      status: merged.status || undefined,
      cari: merged.search || undefined,
      halaman: merged.page > 1 ? merged.page : undefined,
      per: merged.perPage !== 20 ? merged.perPage : undefined,
    },
  });
}
const clearFilters = () => applyFilters({ status: '', search: '', page: 1 });
// Ganti ukuran tanpa kehilangan posisi: buka halaman yang memuat baris teratas sekarang.
const setPerPage = (size) => applyFilters({ perPage: size, page: Math.floor(((filters.value.page - 1) * filters.value.perPage) / size) + 1 });

async function retry(item) {
  actionError.value = '';
  retrying.value = item.id;
  try {
    await retryNotification(item.id);
    toast.success(`Pesan ke ${item.recipient} dijadwalkan untuk dikirim ulang.`);
    await load();
  } catch (error) {
    actionError.value = error.message;
  } finally {
    retrying.value = null;
  }
}

// Dialog uji coba dipakai bersama oleh email dan WhatsApp; `testKind` menentukan isi dan tujuannya.
const testKinds = {
  email: { title: 'Kirim email uji coba', noun: 'Email', label: 'Email tujuan', type: 'email', inputmode: 'email', autocomplete: 'email', send: sendTestEmail },
  whatsapp: { title: 'Kirim WhatsApp uji coba', noun: 'Pesan WhatsApp', label: 'Nomor WhatsApp tujuan', type: 'tel', inputmode: 'tel', autocomplete: 'tel', send: sendTestWhatsapp },
};
const channelLabels = { email: 'Email', dbis: 'DBIS', whatsapp: 'WhatsApp' };
const testKind = ref(testKinds.email);
const testDialog = ref(false);
const testRecipient = ref('');
const testError = ref('');
const sendingTest = ref(false);

function openTestDialog(kind) {
  testKind.value = kind;
  testRecipient.value = kind === testKinds.email ? auth.user.email : '';
  testError.value = '';
  testDialog.value = true;
}

async function submitTest() {
  testError.value = '';
  sendingTest.value = true;
  try {
    await testKind.value.send(testRecipient.value);
    testDialog.value = false;
    toast.success(`${testKind.value.noun} uji coba masuk antrean dan dikirim dalam satu menit.`);
    await load();
  } catch (error) {
    testError.value = error.details?.find((d) => d.field === 'recipient')?.message ?? error.message;
  } finally {
    sendingTest.value = false;
  }
}

const emptyMessage = computed(() => {
  if (!hasFilter.value) return 'Belum ada pesan keluar. Setiap email, pesan WhatsApp, dan pesan DBIS yang dikirim sistem tercatat di sini beserta status pengirimannya.';
  const parts = [];
  if (filters.value.status) parts.push(`berstatus ${statusLabel(filters.value.status)}`);
  if (filters.value.search) parts.push(`yang cocok dengan "${filters.value.search}"`);
  return `Tidak ada pesan keluar ${parts.join(' ')}.`;
});
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <InlineAlert
      v-if="actionError"
      tone="bahaya"
    >
      {{ actionError }}
    </InlineAlert>

    <PageIntro v-if="auth.user.role === 'admin' && !paused">
      <BaseButton
        variant="secondary"
        @click="openTestDialog(testKinds.whatsapp)"
      >
        Kirim WhatsApp uji coba
      </BaseButton>
      <BaseButton
        @click="openTestDialog(testKinds.email)"
      >
        Kirim email uji coba
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar pesan keluar"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StatusTabs
        :model-value="filters.status"
        :options="statusOptions"
        label="Saring menurut status"
        class="border-b border-garis"
        @update:model-value="applyFilters({ status: $event, page: 1 })"
      />
      <ListToolbar
        :search="filters.search"
        search-label="Cari penerima atau subjek"
        :total="list.state === 'ready' ? list.total : null"
        noun="pesan"
        @update:search="applyFilters({ search: $event, page: 1 })"
      />
      <StateMessage
        v-if="list.state === 'loading'"
        kind="loading"
        message="Memuat daftar pesan keluar…"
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
        :message="emptyMessage"
      >
        <BaseButton
          v-if="hasFilter"
          variant="secondary"
          @click="clearFilters"
        >
          Hapus filter
        </BaseButton>
      </StateMessage>

      <template v-else>
        <!-- HP: kartu per baris. -->
        <ul class="divide-y divide-garis md:hidden">
          <li
            v-for="(item, i) in list.items"
            :key="item.id"
            class="relative flex flex-col gap-2 py-4 pr-4 pl-12"
          >
            <span
              class="absolute left-4 top-4 text-sm tabular-nums text-teks-samar"
              aria-hidden="true"
            >{{ (filters.page - 1) * filters.perPage + i + 1 }}</span>
            <div class="flex items-start justify-between gap-3">
              <StatusChip :value="item.status" />
              <span class="text-xs tabular-nums text-teks-samar">{{ formatDateTime(item.updatedAt) }}</span>
            </div>
            <p class="text-sm font-medium text-teks">
              {{ item.subject }}
            </p>
            <p class="break-words text-sm text-teks-lembut">
              {{ channelLabels[item.channel] }}, {{ item.recipient }}
            </p>
            <p
              v-if="['failed', 'ditahan'].includes(item.status) && item.lastError"
              class="text-sm text-teks-lembut"
            >
              Alasan: {{ item.lastError }}
            </p>
            <BaseButton
              v-if="!paused && ['failed', 'ditahan'].includes(item.status)"
              variant="secondary"
              block
              :loading="retrying === item.id"
              loading-text="Menjadwalkan…"
              @click="retry(item)"
            >
              Kirim ulang
            </BaseButton>
          </li>
        </ul>

        <div class="hidden overflow-x-auto md:block">
          <table class="w-full text-left text-sm">
            <thead class="bg-permukaan-2 text-teks-lembut">
              <tr>
                <th
                  scope="col"
                  class="w-12 px-3 py-2 text-right font-medium"
                >
                  No
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Status
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Penerima
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  Subjek
                </th>
                <th
                  scope="col"
                  class="hidden px-3 py-2 font-medium lg:table-cell"
                >
                  Percobaan
                </th>
                <th
                  scope="col"
                  class="hidden px-3 py-2 font-medium lg:table-cell"
                >
                  Diperbarui
                </th>
                <th
                  scope="col"
                  class="px-3 py-2 font-medium"
                >
                  <span class="sr-only">Aksi</span>
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-garis">
              <tr
                v-for="(item, i) in list.items"
                :key="item.id"
                class="align-top hover:bg-permukaan-2"
              >
                <td class="px-3 py-2 text-right tabular-nums text-teks-lembut">
                  {{ (filters.page - 1) * filters.perPage + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="item.status" />
                </td>
                <td class="max-w-[13rem] px-3 py-2 text-teks">
                  <!-- Alamat panjang dipotong dengan tooltip, bukan dipatahkan di tengah kata. -->
                  <span
                    class="block truncate"
                    :title="item.recipient"
                  >{{ channelLabels[item.channel] }}, {{ item.recipient }}</span>
                </td>
                <td class="max-w-[19rem] px-3 py-2 text-teks">
                  <!-- Subjek dan alasan gagal masing-masing satu baris; teks lengkap di tooltip dan di detail pesan. -->
                  <span
                    class="block truncate"
                    :title="item.subject"
                  >{{ item.subject }}</span>
                  <span
                    v-if="['failed', 'ditahan'].includes(item.status) && item.lastError"
                    class="mt-0.5 block truncate text-teks-lembut"
                    :title="item.lastError"
                  >Alasan: {{ item.lastError }}</span>
                </td>
                <td class="hidden px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ item.attempts }}
                </td>
                <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ formatDateTime(item.updatedAt) }}
                </td>
                <td class="px-3 py-1.5 text-right">
                  <BaseButton
                    v-if="!paused && ['failed', 'ditahan'].includes(item.status)"
                    variant="secondary"
                    compact
                    :loading="retrying === item.id"
                    loading-text="Menjadwalkan…"
                    @click="retry(item)"
                  >
                    Kirim ulang
                  </BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <ListPager
          :page="filters.page"
          :page-count="pageCount"
          :per-page="filters.perPage"
          :page-sizes="PAGE_SIZES"
          :total="list.total"
          noun="pesan"
          @go="applyFilters({ page: $event })"
          @size="setPerPage"
        />
      </template>
    </section>

    <BaseDialog
      v-model:open="testDialog"
      :title="testKind.title"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="submitTest"
      >
        <p class="text-base text-teks-lembut">
          {{ testKind.noun }} masuk antrean outbox dan dikirim worker dalam satu menit. Statusnya bisa dipantau di daftar ini.
        </p>
        <BaseField
          v-slot="field"
          :label="testKind.label"
          :error="testError"
        >
          <TextInput
            :id="field.id"
            v-model="testRecipient"
            :type="testKind.type"
            :autocomplete="testKind.autocomplete"
            :inputmode="testKind.inputmode"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="testDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="sendingTest"
            loading-text="Mengirim…"
          >
            {{ testKind.title }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
