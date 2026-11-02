<script setup>
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { listOutbox, retryNotification, sendTestEmail } from '../../api/notifications';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import PageIntro from '../../components/PageIntro.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextInput from '../../components/TextInput.vue';
import { formatDateTime, formatNumber } from '../../lib/format';
import { statusLabel } from '../../lib/status';
import { useAuthStore } from '../../stores/auth';
import { useOutboxStore } from '../../stores/outbox';
import { useToastStore } from '../../stores/toast';

const LIMIT = 20;
const statusOptions = ['pending', 'sent', 'failed'];

const auth = useAuthStore();
const toast = useToastStore();
const outbox = useOutboxStore();
const route = useRoute();
const router = useRouter();

// Filter disimpan di query URL, jadi tautan dari beranda (?status=failed) dan tombol kembali tetap berfungsi.
const filters = computed(() => ({
  status: statusOptions.includes(route.query.status) ? route.query.status : '',
  search: typeof route.query.cari === 'string' ? route.query.cari : '',
  page: Math.max(1, Number(route.query.halaman) || 1),
}));
const searchText = ref(filters.value.search);
const hasFilter = computed(() => Boolean(filters.value.status || filters.value.search));

const list = ref({ state: 'loading', items: [], total: 0 });
const pageCount = computed(() => Math.max(1, Math.ceil(list.value.total / LIMIT)));
const actionError = ref('');
const retrying = ref(null);

async function load() {
  list.value = { ...list.value, state: 'loading' };
  try {
    const { items, meta } = await listOutbox({
      status: filters.value.status, search: filters.value.search, page: filters.value.page, limit: LIMIT, sort: '-createdAt',
    });
    list.value = { state: 'ready', items, total: meta.total };
  } catch {
    list.value = { state: 'error', items: [], total: 0 };
  }
}
watch(filters, () => {
  searchText.value = filters.value.search;
  load();
}, { immediate: true });

function applyFilters(next) {
  const merged = { ...filters.value, ...next };
  router.push({
    query: { status: merged.status || undefined, cari: merged.search || undefined, halaman: merged.page > 1 ? merged.page : undefined },
  });
}
const clearFilters = () => router.push({ query: {} });

async function retry(item) {
  actionError.value = '';
  retrying.value = item.id;
  try {
    await retryNotification(item.id);
    toast.success(`Pesan ke ${item.recipient} dijadwalkan untuk dikirim ulang.`);
    await Promise.all([load(), outbox.refresh()]);
  } catch (error) {
    actionError.value = error.message;
  } finally {
    retrying.value = null;
  }
}

const testDialog = ref(false);
const testRecipient = ref('');
const testError = ref('');
const sendingTest = ref(false);

function openTestDialog() {
  testRecipient.value = auth.user.email;
  testError.value = '';
  testDialog.value = true;
}

async function submitTest() {
  testError.value = '';
  sendingTest.value = true;
  try {
    await sendTestEmail(testRecipient.value);
    testDialog.value = false;
    toast.success('Email uji coba masuk antrean dan dikirim dalam satu menit.');
    await load();
  } catch (error) {
    testError.value = error.details?.find((d) => d.field === 'recipient')?.message ?? error.message;
  } finally {
    sendingTest.value = false;
  }
}

const emptyMessage = computed(() => {
  if (!hasFilter.value) return 'Belum ada pesan keluar. Setiap email dan pesan DBIS yang dikirim sistem tercatat di sini beserta status pengirimannya.';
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

    <PageIntro
      description="Semua email dan pesan DBIS yang dikirim sistem beserta status pengirimannya. Pesan yang gagal setelah tiga percobaan bisa dikirim ulang dari sini."
    >
      <BaseButton
        v-if="auth.user.role === 'admin'"
        @click="openTestDialog"
      >
        Kirim email uji coba
      </BaseButton>
    </PageIntro>

    <section
      aria-label="Daftar pesan keluar"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <form
        class="flex flex-col gap-4 border-b border-garis px-4 py-4 sm:flex-row sm:flex-wrap sm:items-end md:px-6"
        role="search"
        @submit.prevent="applyFilters({ search: searchText.trim(), page: 1 })"
      >
        <BaseField
          v-slot="field"
          label="Status"
        >
          <select
            :id="field.id"
            :value="filters.status"
            class="h-11 w-full rounded-md border border-garis-kuat bg-permukaan px-3 text-base text-teks sm:w-44"
            @change="applyFilters({ status: $event.target.value, page: 1 })"
          >
            <option value="">
              Semua status
            </option>
            <option
              v-for="value in statusOptions"
              :key="value"
              :value="value"
            >
              {{ statusLabel(value) }}
            </option>
          </select>
        </BaseField>
        <BaseField
          v-slot="field"
          label="Cari penerima atau subjek"
        >
          <div class="flex gap-2">
            <TextInput
              :id="field.id"
              v-model="searchText"
              type="search"
              class="sm:w-64"
            />
            <BaseButton
              type="submit"
              variant="secondary"
            >
              Cari
            </BaseButton>
          </div>
        </BaseField>
      </form>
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
            >{{ (filters.page - 1) * LIMIT + i + 1 }}</span>
            <div class="flex items-start justify-between gap-3">
              <StatusChip :value="item.status" />
              <span class="text-xs tabular-nums text-teks-samar">{{ formatDateTime(item.updatedAt) }}</span>
            </div>
            <p class="text-sm font-medium text-teks">
              {{ item.subject }}
            </p>
            <p class="break-all text-sm text-teks-lembut">
              {{ item.recipient }}
            </p>
            <p
              v-if="item.status === 'failed' && item.lastError"
              class="text-sm text-teks-lembut"
            >
              Alasan: {{ item.lastError }}
            </p>
            <BaseButton
              v-if="item.status === 'failed'"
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
                  {{ (filters.page - 1) * LIMIT + i + 1 }}
                </td>
                <td class="px-3 py-2">
                  <StatusChip :value="item.status" />
                </td>
                <td class="break-all px-3 py-2 text-teks">
                  {{ item.recipient }}
                </td>
                <td class="px-3 py-2 text-teks">
                  {{ item.subject }}
                  <p
                    v-if="item.status === 'failed' && item.lastError"
                    class="mt-0.5 text-teks-lembut"
                  >
                    Alasan: {{ item.lastError }}
                  </p>
                </td>
                <td class="hidden px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ item.attempts }}
                </td>
                <td class="hidden whitespace-nowrap px-3 py-2 tabular-nums text-teks lg:table-cell">
                  {{ formatDateTime(item.updatedAt) }}
                </td>
                <td class="px-3 py-1.5 text-right">
                  <BaseButton
                    v-if="item.status === 'failed'"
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

        <nav
          v-if="pageCount > 1"
          aria-label="Halaman daftar"
          class="flex flex-wrap items-center justify-between gap-3 border-t border-garis px-4 py-3"
        >
          <p class="text-sm tabular-nums text-teks-lembut">
            Halaman {{ filters.page }} dari {{ pageCount }}, total {{ formatNumber(list.total) }} pesan
          </p>
          <div class="flex gap-2">
            <BaseButton
              variant="secondary"
              :disabled="filters.page <= 1"
              @click="applyFilters({ page: filters.page - 1 })"
            >
              Sebelumnya
            </BaseButton>
            <BaseButton
              variant="secondary"
              :disabled="filters.page >= pageCount"
              @click="applyFilters({ page: filters.page + 1 })"
            >
              Berikutnya
            </BaseButton>
          </div>
        </nav>
      </template>
    </section>

    <BaseDialog
      v-model:open="testDialog"
      title="Kirim email uji coba"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="submitTest"
      >
        <p class="text-base text-teks-lembut">
          Email masuk antrean outbox dan dikirim worker dalam satu menit. Statusnya bisa dipantau di daftar ini.
        </p>
        <BaseField
          v-slot="field"
          label="Email tujuan"
          :error="testError"
        >
          <TextInput
            :id="field.id"
            v-model="testRecipient"
            type="email"
            autocomplete="email"
            inputmode="email"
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
            Kirim email uji coba
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
