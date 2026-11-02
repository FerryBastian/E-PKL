<script setup>
import { computed, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Download from '@carbon/icons/es/download/16';
import { downloadFile } from '../../api/files';
import * as schoolsApi from '../../api/schools';
import AppIcon from '../../components/AppIcon';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import FileField from '../../components/FileField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StageTrail from '../../components/StageTrail.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDateTime } from '../../lib/format';
import { proposalSteps, statusLabel } from '../../lib/status';
import { useToastStore } from '../../stores/toast';

const route = useRoute();
const toast = useToastStore();
const id = computed(() => Number(route.params.id));

const page = ref({ state: 'loading', proposal: null });
async function load() {
  try {
    page.value = { state: 'ready', proposal: await schoolsApi.getProposal(id.value) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', proposal: null };
  }
}
watch(id, load, { immediate: true });
const proposal = computed(() => page.value.proposal);

// Tahap Pembahasan boleh dilewati; jika dilewati, tahap itu tidak ditampilkan sebagai selesai.
const steps = computed(() => {
  if (!proposal.value) return proposalSteps;
  const visited = proposal.value.logs.some((log) => log.toStatus === 'pembahasan') || proposal.value.status === 'pembahasan';
  const past = proposalSteps.findIndex((s) => s.key === proposal.value.status) > proposalSteps.findIndex((s) => s.key === 'pembahasan');
  return past && !visited ? proposalSteps.filter((s) => s.key !== 'pembahasan') : proposalSteps;
});

// Aksi per status, mengikuti state machine di backend. `primary` menandai satu langkah utama.
const actionsByStatus = {
  draft: [{ to: 'review_internal', label: 'Ajukan ke review internal', primary: true }],
  review_internal: [
    { to: 'dikirim', label: 'Kirim ke sekolah', primary: true },
    { to: 'draft', label: 'Kembalikan ke draft', noteLabel: 'Alasan dikembalikan', noteRequired: true },
  ],
  dikirim: [{ to: 'direspons', label: 'Catat respons sekolah', primary: true, noteLabel: 'Isi respons sekolah', noteRequired: true }],
  direspons: [
    { to: 'final', label: 'Tandai final', primary: true },
    { to: 'pembahasan', label: 'Mulai pembahasan' },
  ],
  pembahasan: [{ to: 'final', label: 'Tandai final', primary: true }],
  final: [{ to: 'ditandatangani', label: 'Unggah MOU bertanda tangan', primary: true, needsMou: true }],
  ditandatangani: [],
};
const actions = computed(() => (proposal.value ? actionsByStatus[proposal.value.status] : []));
const editable = computed(() => ['draft', 'pembahasan'].includes(proposal.value?.status));

const moveDialog = ref(false);
const move = reactive({ action: null, catatan: '', mou: { fileId: null, nomor: '', tanggalMulai: '', tanggalBerakhir: '' }, saving: false, error: '', errors: {} });
function openMove(action) {
  Object.assign(move, { action, catatan: '', mou: { fileId: null, nomor: '', tanggalMulai: '', tanggalBerakhir: '' }, saving: false, error: '', errors: {} });
  moveDialog.value = true;
}
async function confirmMove() {
  move.saving = true;
  move.error = '';
  move.errors = {};
  const body = { to: move.action.to, catatan: move.catatan || null };
  if (move.action.needsMou) {
    body.mou = { fileId: move.mou.fileId, nomor: move.mou.nomor || null, tanggalMulai: move.mou.tanggalMulai || null, tanggalBerakhir: move.mou.tanggalBerakhir || null };
  }
  try {
    page.value.proposal = await schoolsApi.transitionProposal(id.value, body);
    toast.success(`Status proposal: ${statusLabel(move.action.to)}.`);
    moveDialog.value = false;
  } catch (error) {
    if (!error.details) {
      move.error = error.message;
      return;
    }
    // Error untuk field yang tidak ada di dialog ini (mis. file proposal belum diunggah) tampil sebagai pesan umum.
    const shown = new Set(['catatan', ...(move.action.needsMou ? ['fileId', 'nomor', 'tanggalMulai', 'tanggalBerakhir'] : [])]);
    const details = error.details.map((d) => ({ field: d.field.replace(/^mou\./, ''), message: d.message }));
    move.errors = Object.fromEntries(details.filter((d) => shown.has(d.field)).map((d) => [d.field, d.message]));
    move.error = details.filter((d) => !shown.has(d.field)).map((d) => d.message).join(' ');
  } finally {
    move.saving = false;
  }
}

const editDialog = ref(false);
const edit = reactive({ judul: '', fileId: null, saving: false, error: '', errors: {} });
function openEdit() {
  Object.assign(edit, { judul: proposal.value.judul, fileId: proposal.value.fileId, saving: false, error: '', errors: {} });
  editDialog.value = true;
}
async function saveEdit() {
  edit.saving = true;
  edit.error = '';
  edit.errors = {};
  try {
    page.value.proposal = await schoolsApi.updateProposal(id.value, { judul: edit.judul, fileId: edit.fileId });
    toast.success('Proposal disimpan.');
    editDialog.value = false;
  } catch (error) {
    if (error.details) edit.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else edit.error = error.message;
  } finally {
    edit.saving = false;
  }
}

const note = reactive({ text: '', saving: false, error: '' });
async function addNote() {
  note.error = '';
  if (!note.text.trim()) {
    note.error = 'Tulis catatan terlebih dulu.';
    return;
  }
  note.saving = true;
  try {
    page.value.proposal = await schoolsApi.addProposalNote(id.value, note.text.trim());
    note.text = '';
    toast.success('Catatan ditambahkan.');
  } catch (error) {
    note.error = error.details?.[0]?.message ?? error.message;
  } finally {
    note.saving = false;
  }
}

const downloadError = ref('');
async function download(file) {
  downloadError.value = '';
  try {
    await downloadFile(file.id, file.originalName);
  } catch (error) {
    downloadError.value = error.message;
  }
}

function describe(log) {
  if (log.event === 'dibuat') return 'Proposal dibuat';
  if (log.event === 'status') return `${statusLabel(log.fromStatus)} ke ${statusLabel(log.toStatus)}`;
  if (log.event === 'diubah') return 'Proposal diubah';
  return 'Catatan';
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat proposal…"
    />
    <section
      v-else-if="page.state === 'missing'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        kind="empty"
        message="Proposal tidak ditemukan."
      >
        <RouterLink
          :to="{ name: 'proposal-mou' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke daftar proposal
        </RouterLink>
      </StateMessage>
    </section>
    <section
      v-else-if="page.state === 'error'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        kind="error"
        message="Proposal tidak dapat dimuat. Periksa koneksi lalu coba lagi."
      >
        <BaseButton
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
      </StateMessage>
    </section>

    <template v-else>
      <RouterLink
        :to="{ name: 'proposal-mou' }"
        class="inline-flex h-11 items-center self-start text-sm text-primer underline-offset-2 hover:underline"
      >
        Kembali ke daftar proposal
      </RouterLink>

      <header class="flex flex-col gap-1">
        <h2 class="text-xl font-semibold md:text-2xl">
          {{ proposal.judul }}
        </h2>
        <RouterLink
          :to="{ name: 'sekolah-detail', params: { id: proposal.school.id } }"
          class="inline-flex min-h-11 items-center self-start text-base text-primer underline-offset-2 hover:underline"
        >
          {{ proposal.school.name }}
        </RouterLink>
      </header>

      <div class="grid items-start gap-4 lg:gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="judul-tahap"
            class="flex flex-col gap-5 rounded-lg border border-garis bg-permukaan p-4 md:p-6"
          >
            <h3
              id="judul-tahap"
              class="sr-only"
            >
              Tahap proposal
            </h3>
            <StageTrail
              :steps="steps"
              :current="proposal.status"
              label="Tahap proposal MOU"
            />
            <dl class="grid gap-x-6 gap-y-1 border-t border-garis pt-4 text-sm @md:grid-cols-[auto_1fr]">
              <dt class="text-teks-lembut">
                File proposal
              </dt>
              <dd>
                <button
                  v-if="proposal.file"
                  type="button"
                  class="inline-flex min-h-11 items-center gap-1.5 text-left text-primer underline-offset-2 hover:underline md:min-h-0"
                  @click="download(proposal.file)"
                >
                  <AppIcon :icon="Download" />
                  {{ proposal.file.originalName }}
                </button>
                <span
                  v-else
                  class="text-teks"
                >Belum diunggah</span>
              </dd>
              <template v-if="proposal.mou">
                <dt class="text-teks-lembut">
                  MOU hasil
                </dt>
                <dd class="flex flex-wrap items-center gap-2 text-teks">
                  <span class="font-mono">{{ proposal.mou.nomor || 'tanpa nomor' }}</span>
                  <StatusChip :value="proposal.mou.status" />
                  <RouterLink
                    :to="{ name: 'sekolah-detail', params: { id: proposal.school.id } }"
                    class="text-primer underline-offset-2 hover:underline"
                  >
                    {{ proposal.mou.status === 'draft' ? 'Validasi di halaman sekolah' : 'Lihat di halaman sekolah' }}
                  </RouterLink>
                </dd>
              </template>
            </dl>
            <InlineAlert
              v-if="downloadError"
              tone="bahaya"
            >
              {{ downloadError }}
            </InlineAlert>
            <div
              v-if="actions.length || editable"
              class="flex flex-col gap-2 border-t border-garis pt-4 sm:flex-row sm:flex-wrap"
            >
              <BaseButton
                v-for="action in actions"
                :key="action.to"
                :variant="action.primary ? 'primary' : 'secondary'"
                @click="openMove(action)"
              >
                {{ action.label }}
              </BaseButton>
              <BaseButton
                v-if="editable"
                variant="text"
                @click="openEdit"
              >
                Ubah judul atau file
              </BaseButton>
            </div>
          </section>
        </div>
        <div class="@container flex min-w-0 flex-col gap-4 lg:gap-6">
          <section
            aria-labelledby="judul-riwayat"
            class="rounded-lg border border-garis bg-permukaan"
          >
            <h3
              id="judul-riwayat"
              class="border-b border-garis px-4 py-3 text-lg font-semibold md:px-6"
            >
              Riwayat dan catatan
            </h3>
            <ol class="divide-y divide-garis">
              <li
                v-for="log in [...proposal.logs].reverse()"
                :key="log.id"
                class="flex flex-col gap-1 px-4 py-3 md:px-6"
              >
                <span class="text-sm font-medium text-teks">{{ describe(log) }}</span>
                <p
                  v-if="log.catatan"
                  class="max-w-prose whitespace-pre-line text-base text-teks"
                >
                  {{ log.catatan }}
                </p>
                <span class="text-xs tabular-nums text-teks-samar">{{ log.actor?.name ?? 'Sistem' }}, {{ formatDateTime(log.createdAt) }}</span>
              </li>
            </ol>
            <form
              class="flex flex-col gap-3 border-t border-garis px-4 py-4 md:px-6"
              novalidate
              @submit.prevent="addNote"
            >
              <BaseField
                v-slot="field"
                label="Tambah catatan pembahasan"
                :error="note.error"
              >
                <TextArea
                  :id="field.id"
                  v-model="note.text"
                  :rows="3"
                  :invalid="field.invalid"
                  :described-by="field.describedBy"
                />
              </BaseField>
              <div class="flex md:justify-end">
                <BaseButton
                  type="submit"
                  variant="secondary"
                  :loading="note.saving"
                  loading-text="Menyimpan…"
                  class="max-md:w-full"
                >
                  Simpan catatan
                </BaseButton>
              </div>
            </form>
          </section>
        </div>
      </div>
    </template>

    <BaseDialog
      v-model:open="moveDialog"
      :title="move.action?.label ?? ''"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="confirmMove"
      >
        <p class="text-base text-teks">
          Status proposal berubah dari <strong class="font-semibold">{{ statusLabel(proposal?.status) }}</strong> ke <strong class="font-semibold">{{ statusLabel(move.action?.to) }}</strong>.
        </p>
        <InlineAlert
          v-if="move.error"
          tone="bahaya"
        >
          {{ move.error }}
        </InlineAlert>
        <template v-if="move.action?.needsMou">
          <p class="text-sm text-teks-lembut">
            MOU ini masuk ke halaman sekolah sebagai draft. Validasi di sana agar MOU aktif.
          </p>
          <FileField
            v-model="move.mou.fileId"
            label="File MOU bertanda tangan"
            category="mou"
            :error="move.errors.fileId"
          />
          <BaseField
            v-slot="field"
            label="Nomor MOU"
            optional
            :error="move.errors.nomor"
          >
            <TextInput
              :id="field.id"
              v-model="move.mou.nomor"
              autocomplete="off"
              class="font-mono"
              :invalid="field.invalid"
              :described-by="field.describedBy"
            />
          </BaseField>
          <div class="grid gap-4 md:grid-cols-2">
            <BaseField
              v-slot="field"
              label="Tanggal mulai"
              optional
              :error="move.errors.tanggalMulai"
            >
              <TextInput
                :id="field.id"
                v-model="move.mou.tanggalMulai"
                type="date"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
            <BaseField
              v-slot="field"
              label="Tanggal berakhir"
              optional
              :error="move.errors.tanggalBerakhir"
            >
              <TextInput
                :id="field.id"
                v-model="move.mou.tanggalBerakhir"
                type="date"
                :invalid="field.invalid"
                :described-by="field.describedBy"
              />
            </BaseField>
          </div>
        </template>
        <BaseField
          v-slot="field"
          :label="move.action?.noteLabel ?? 'Catatan'"
          :optional="!move.action?.noteRequired"
          :error="move.errors.catatan"
        >
          <TextArea
            :id="field.id"
            v-model="move.catatan"
            :rows="3"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="moveDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="move.saving"
            loading-text="Menyimpan…"
          >
            {{ move.action?.label }}
          </BaseButton>
        </div>
      </form>
    </BaseDialog>

    <BaseDialog
      v-model:open="editDialog"
      title="Ubah proposal"
    >
      <form
        class="flex flex-col gap-4"
        novalidate
        @submit.prevent="saveEdit"
      >
        <InlineAlert
          v-if="edit.error"
          tone="bahaya"
        >
          {{ edit.error }}
        </InlineAlert>
        <BaseField
          v-slot="field"
          label="Judul proposal"
          :error="edit.errors.judul"
        >
          <TextInput
            :id="field.id"
            v-model="edit.judul"
            autocomplete="off"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <FileField
          v-model="edit.fileId"
          label="File proposal"
          category="proposal_mou"
          :current="proposal?.file"
          :error="edit.errors.fileId"
        />
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="editDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            type="submit"
            :loading="edit.saving"
            loading-text="Menyimpan…"
          >
            Simpan proposal
          </BaseButton>
        </div>
      </form>
    </BaseDialog>
  </div>
</template>
