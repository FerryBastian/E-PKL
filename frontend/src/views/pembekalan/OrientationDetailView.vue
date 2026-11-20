<script setup>
import { sentOrHeld } from '../../lib/delivery';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { setDbisActivation } from '../../api/dbis';
import { deleteOrientation, getOrientation, inviteParticipants, recordOrientationAttendance } from '../../api/orientations';
import { listParticipants } from '../../api/participants';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import StateMessage from '../../components/StateMessage.vue';
import StatusChip from '../../components/StatusChip.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDateLong, formatPeriod } from '../../lib/format';
import { today as todayString } from '../../lib/today';
import { useFilePreviewStore } from '../../stores/file-preview';
import { useToastStore } from '../../stores/toast';
import OrientationFormDialog from './OrientationFormDialog.vue';
import StatementSignDialog from './StatementSignDialog.vue';

const route = useRoute();
const router = useRouter();
const toast = useToastStore();
const id = computed(() => Number(route.params.id));
const page = ref({ state: 'loading', session: null });
async function load() {
  try {
    page.value = { state: 'ready', session: await getOrientation(id.value) };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'missing' : 'error', session: null };
  }
}
watch(id, load, { immediate: true });
const session = computed(() => page.value.session);
const upcoming = computed(() => session.value && session.value.tanggal >= todayString());
// Sesi bisa diubah atau dihapus selama kehadiran belum dicatat (aturan yang sama dengan backend).
const editable = computed(() => session.value?.attendees.every((a) => a.kehadiran === 'diundang'));

const editDialog = ref(false);
function edited(updated) {
  page.value.session = updated;
  toast.success('Sesi pembekalan diperbarui.');
}

const deleteDialog = ref(false);
const deleting = ref({ saving: false, error: '' });
function openDelete() {
  deleting.value = { saving: false, error: '' };
  deleteDialog.value = true;
}
async function removeSession() {
  deleting.value = { saving: true, error: '' };
  try {
    const { message } = await deleteOrientation(id.value);
    deleteDialog.value = false;
    toast.success(message);
    router.push({ name: 'pembekalan' });
  } catch (error) {
    deleting.value = { saving: false, error: error.message };
  }
}

const actionError = ref('');
const busy = ref('');

// Surat pernyataan ditandatangani peserta yang hadir (permintaan klien 2026-11-20): tombol Tanda tangan membuka suratnya
// dulu, tanda tangan dibubuhkan di bagian paling bawah. Surat yang sudah ada bisa dilihat atau ditandatangani ulang.
const files = useFilePreviewStore();
const statementOf = (a) => a.participant.documents?.find((d) => d.status === 'terverifikasi') ?? null;
const signing = ref(null);
const signDialog = ref(false);
function openSign(attendee) {
  signing.value = attendee;
  signDialog.value = true;
}
const showStatement = (a) => files.openFile({ id: statementOf(a).fileId, originalName: `Surat pernyataan ${a.participant.nama}.pdf` });
async function mark(participantId, kehadiran) {
  actionError.value = '';
  busy.value = `${participantId}-${kehadiran}`;
  try {
    page.value.session = await recordOrientationAttendance(id.value, [{ participantId, kehadiran }]);
    const updated = page.value.session.attendees.find((a) => a.participant.id === participantId).participant;
    toast.success(kehadiran === 'hadir'
      ? (updated.status === 'siap_mulai' ? `${updated.nama} hadir dan sekarang Siap Mulai.` : `${updated.nama} dicatat hadir.`)
      : 'Peserta dicatat tidak hadir. Undang ke sesi lain bila perlu.');
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}
async function activate(participantId) {
  actionError.value = '';
  busy.value = `${participantId}-dbis`;
  try {
    await setDbisActivation(participantId, 'aktif');
    await load();
    toast.success('Akun DBIS ditandai aktif.');
  } catch (error) {
    actionError.value = error.message;
  } finally {
    busy.value = '';
  }
}

// Undang peserta: hanya peserta Data Lengkap yang belum punya undangan aktif.
const inviteDialog = ref(false);
const candidates = ref({ state: 'loading', items: [] });
const chosen = ref([]);
const inviteError = ref('');
const inviting = ref(false);
async function openInvite() {
  chosen.value = [];
  inviteError.value = '';
  inviteDialog.value = true;
  candidates.value = { state: 'loading', items: [] };
  try {
    candidates.value = { state: 'ready', items: (await listParticipants({ pembekalan: 'belum', limit: 100, sort: 'tanggalMasuk' })).items };
  } catch {
    candidates.value = { state: 'error', items: [] };
  }
}
async function sendInvites() {
  inviteError.value = '';
  if (!chosen.value.length) {
    inviteError.value = 'Pilih minimal satu peserta.';
    return;
  }
  inviting.value = true;
  try {
    const { data, message } = await inviteParticipants(id.value, chosen.value);
    page.value.session = data;
    toast.success(message);
    inviteDialog.value = false;
  } catch (error) {
    inviteError.value = error.details ? error.details.map((d) => d.message).join(' ') : error.message;
  } finally {
    inviting.value = false;
  }
}
</script>

<template>
  <div class="flex flex-col gap-4 lg:gap-6">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat sesi pembekalan…"
    />
    <section
      v-else-if="page.state !== 'ready'"
      class="rounded-lg border border-garis bg-permukaan"
    >
      <StateMessage
        :kind="page.state === 'error' ? 'error' : 'empty'"
        :message="page.state === 'missing' ? 'Sesi pembekalan tidak ditemukan.' : 'Sesi tidak dapat dimuat. Periksa koneksi lalu coba lagi.'"
      >
        <BaseButton
          v-if="page.state === 'error'"
          variant="secondary"
          @click="load"
        >
          Coba lagi
        </BaseButton>
        <RouterLink
          v-else
          :to="{ name: 'pembekalan' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke Pembekalan
        </RouterLink>
      </StateMessage>
    </section>

    <template v-else>
      <header class="flex flex-col gap-1">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <h2 class="text-xl font-semibold md:text-2xl">
            {{ formatDateLong(session.tanggal) }}, {{ session.waktu }} WIB
          </h2>
          <BaseButton
            v-if="editable"
            variant="secondary"
            class="shrink-0 max-sm:w-full"
            @click="editDialog = true"
          >
            Ubah sesi
          </BaseButton>
        </div>
        <p class="text-base text-teks">
          {{ session.lokasi }}
        </p>
        <p class="text-base text-teks-lembut">
          Kontak: {{ session.kontakNama }}{{ session.kontakNomor ? ',' : '' }}
          <a
            v-if="session.kontakNomor"
            :href="`tel:${session.kontakNomor.replace(/[^\d+]/g, '')}`"
            class="tabular-nums text-tautan underline underline-offset-2"
          >{{ session.kontakNomor }}</a>
        </p>
        <p
          v-if="session.catatan"
          class="max-w-prose text-base text-teks-lembut"
        >
          Catatan: {{ session.catatan }}
        </p>
      </header>

      <InlineAlert
        v-if="actionError"
        tone="bahaya"
      >
        {{ actionError }}
      </InlineAlert>

      <section
        aria-labelledby="judul-peserta"
        class="rounded-lg border border-garis bg-permukaan"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-garis px-4 py-3 md:px-6">
          <h3
            id="judul-peserta"
            class="text-lg font-semibold"
          >
            Peserta ({{ session.attendees.length }})
          </h3>
          <BaseButton
            v-if="upcoming"
            class="max-sm:w-full"
            @click="openInvite"
          >
            Undang peserta
          </BaseButton>
        </div>
        <StateMessage
          v-if="!session.attendees.length"
          kind="empty"
          message="Belum ada peserta yang diundang ke sesi ini."
        />
        <ul
          v-else
          class="divide-y divide-garis"
        >
          <li
            v-for="a in session.attendees"
            :key="a.id"
            class="flex flex-col gap-3 px-4 py-3 md:flex-row md:items-center md:justify-between md:px-6"
          >
            <div class="flex flex-col gap-1">
              <RouterLink
                :to="{ name: 'peserta-detail', params: { id: a.participant.id } }"
                class="inline-flex min-h-11 items-center self-start font-medium text-tautan underline-offset-2 hover:underline md:min-h-0"
              >
                {{ a.participant.nama }}
              </RouterLink>
              <span class="text-sm text-teks-lembut"><span class="font-mono whitespace-nowrap">{{ a.participant.kodePeserta }}</span>, {{ a.participant.school.name }}</span>
              <dl class="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-teks-lembut">
                <div class="flex items-center gap-1.5">
                  <dt>Kehadiran</dt>
                  <dd><StatusChip :value="a.kehadiran" /></dd>
                </div>
                <div class="flex items-center gap-1.5">
                  <dt>Akun DBIS</dt>
                  <dd><StatusChip :value="a.participant.dbisStatus" /></dd>
                </div>
                <div class="flex items-center gap-1.5">
                  <dt>Status peserta</dt>
                  <dd><StatusChip :value="a.participant.status" /></dd>
                </div>
                <div
                  v-if="a.kehadiran === 'hadir'"
                  class="flex items-center gap-1.5"
                >
                  <dt>Surat pernyataan</dt>
                  <dd class="text-teks">
                    {{ statementOf(a) ? 'Sudah ditandatangani' : 'Belum' }}
                  </dd>
                </div>
              </dl>
            </div>
            <div class="flex flex-col gap-2 sm:flex-row">
              <template v-if="a.kehadiran === 'diundang'">
                <BaseButton
                  variant="secondary"
                  compact
                  :loading="busy === `${a.participant.id}-hadir`"
                  loading-text="Menyimpan…"
                  :aria-label="`Catat ${a.participant.nama} hadir`"
                  @click="mark(a.participant.id, 'hadir')"
                >
                  Hadir
                </BaseButton>
                <BaseButton
                  variant="text"
                  compact
                  :loading="busy === `${a.participant.id}-tidak_hadir`"
                  loading-text="Menyimpan…"
                  :aria-label="`Catat ${a.participant.nama} tidak hadir`"
                  @click="mark(a.participant.id, 'tidak_hadir')"
                >
                  Tidak hadir
                </BaseButton>
              </template>
              <template v-else-if="a.kehadiran === 'hadir'">
                <BaseButton
                  v-if="!statementOf(a)"
                  compact
                  :aria-label="`Tanda tangan surat pernyataan ${a.participant.nama}`"
                  @click="openSign(a)"
                >
                  Tanda tangan
                </BaseButton>
                <template v-else>
                  <BaseButton
                    variant="secondary"
                    compact
                    :aria-label="`Lihat surat pernyataan ${a.participant.nama}`"
                    @click="showStatement(a)"
                  >
                    Lihat surat
                  </BaseButton>
                  <BaseButton
                    variant="text"
                    compact
                    :aria-label="`Tanda tangan ulang surat pernyataan ${a.participant.nama}`"
                    @click="openSign(a)"
                  >
                    Tanda tangan ulang
                  </BaseButton>
                </template>
                <BaseButton
                  v-if="a.participant.dbisStatus !== 'aktif'"
                  variant="secondary"
                  compact
                  :loading="busy === `${a.participant.id}-dbis`"
                  loading-text="Menyimpan…"
                  :aria-label="`Tandai akun DBIS ${a.participant.nama} aktif`"
                  @click="activate(a.participant.id)"
                >
                  Tandai DBIS aktif
                </BaseButton>
              </template>
            </div>
          </li>
        </ul>
      </section>

      <section
        v-if="editable"
        class="flex flex-col gap-3 rounded-lg border border-garis bg-permukaan p-4 md:flex-row md:items-center md:justify-between md:p-6"
      >
        <p class="max-w-prose text-base text-teks-lembut">
          Hapus sesi bila jadwal ini batal. Peserta yang sudah diundang menerima pemberitahuan pembatalan dan bisa diundang ke sesi lain.
        </p>
        <BaseButton
          variant="danger"
          class="shrink-0"
          @click="openDelete"
        >
          Hapus sesi
        </BaseButton>
      </section>
    </template>

    <OrientationFormDialog
      v-model:open="editDialog"
      :session="session"
      @saved="edited"
    />

    <BaseDialog
      v-model:open="deleteDialog"
      title="Hapus sesi pembekalan"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Sesi {{ session ? `${formatDateLong(session.tanggal)}, ${session.waktu} WIB` : '' }} akan dihapus.
          <template v-if="session?.attendees.length">
            {{ session.attendees.length }} peserta yang sudah diundang menerima pemberitahuan pembatalan, lalu bisa diundang ke sesi lain.
          </template>
        </p>
        <InlineAlert
          v-if="deleting.error"
          tone="bahaya"
        >
          {{ deleting.error }}
        </InlineAlert>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="deleteDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            variant="danger"
            :loading="deleting.saving"
            loading-text="Menghapus…"
            @click="removeSession"
          >
            Hapus sesi
          </BaseButton>
        </div>
      </div>
    </BaseDialog>

    <BaseDialog
      v-model:open="inviteDialog"
      title="Undang peserta ke pembekalan"
    >
      <div class="flex flex-col gap-4">
        <p class="text-base text-teks">
          Hanya peserta berstatus Data Lengkap yang belum diundang ke sesi lain. {{ sentOrHeld('Undangan dikirim ke email peserta.', 'Undangannya ditahan karena pengiriman email sedang dimatikan.') }}
        </p>
        <InlineAlert
          v-if="inviteError"
          tone="bahaya"
        >
          {{ inviteError }}
        </InlineAlert>
        <StateMessage
          v-if="candidates.state === 'loading'"
          kind="loading"
          message="Memuat peserta…"
        />
        <StateMessage
          v-else-if="candidates.state === 'error'"
          kind="error"
          message="Daftar peserta tidak dapat dimuat."
        />
        <p
          v-else-if="!candidates.items.length"
          class="text-base text-teks-lembut"
        >
          Tidak ada peserta Data Lengkap yang menunggu undangan pembekalan.
        </p>
        <fieldset
          v-else
          class="flex max-h-80 flex-col overflow-y-auto"
        >
          <legend class="sr-only">
            Peserta yang diundang
          </legend>
          <label
            v-for="c in candidates.items"
            :key="c.id"
            class="flex min-h-11 items-start gap-3 py-2 text-base text-teks"
          >
            <input
              v-model="chosen"
              type="checkbox"
              :value="c.id"
              class="mt-1 size-4 rounded-sm accent-tautan"
            >
            <span>
              {{ c.nama }}
              <span class="block text-sm text-teks-lembut">{{ c.school.name }}, {{ formatPeriod(c.tanggalMasuk, c.tanggalSelesai) }}</span>
            </span>
          </label>
        </fieldset>
        <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
          <BaseButton
            variant="text"
            @click="inviteDialog = false"
          >
            Batal
          </BaseButton>
          <BaseButton
            :loading="inviting"
            loading-text="Mengirim undangan…"
            :disabled="!candidates.items.length"
            @click="sendInvites"
          >
            {{ chosen.length ? `Undang ${chosen.length} peserta` : 'Undang peserta' }}
          </BaseButton>
        </div>
      </div>
    </BaseDialog>
    <StatementSignDialog
      v-if="session"
      v-model:open="signDialog"
      :session-id="session.id"
      :attendee="signing"
      @signed="(updated) => { page.session = updated; }"
    />
  </div>
</template>
