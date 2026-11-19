<script setup>
import { computed, reactive, watch } from 'vue';
import { bulkRejectApplicants, bulkScheduleInterviews } from '../../api/applicants';
import BaseButton from '../../components/BaseButton.vue';
import BaseDialog from '../../components/BaseDialog.vue';
import BaseField from '../../components/BaseField.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import TextArea from '../../components/TextArea.vue';
import TextInput from '../../components/TextInput.vue';

// Jadwalkan interview atau tolak beberapa pelamar sekaligus dari satu kuota. Isiannya sama dengan aksi satuan di detail
// pelamar; satu jadwal dan tautan Zoom untuk semua, atau satu alasan penolakan untuk semua.
const props = defineProps({
  mode: { type: String, required: true, validator: (v) => ['schedule', 'reject'].includes(v) },
  applicants: { type: Array, required: true },
  skipped: { type: Number, default: 0 },
});
const open = defineModel('open', { type: Boolean, default: false });
const emit = defineEmits(['done']);

const form = reactive({ tanggal: '', jam: '09:00', zoomUrl: '', catatan: '', alasan: '', saving: false, error: '', errors: {} });
watch(open, (value) => {
  if (value) Object.assign(form, { tanggal: '', jam: '09:00', zoomUrl: '', catatan: '', alasan: '', saving: false, error: '', errors: {} });
});
const isSchedule = computed(() => props.mode === 'schedule');
const count = computed(() => props.applicants.length);
const dirty = computed(() => Boolean(form.tanggal || form.zoomUrl || form.catatan || form.alasan));

async function submit() {
  form.saving = true;
  form.error = '';
  form.errors = {};
  const ids = props.applicants.map((a) => a.id);
  try {
    let result;
    if (isSchedule.value) {
      if (!form.tanggal || !form.jam) {
        form.errors = { scheduledAt: 'Isi tanggal dan jam interview.' };
        return;
      }
      result = await bulkScheduleInterviews({
        ids, scheduledAt: `${form.tanggal}T${form.jam}:00+07:00`, zoomUrl: form.zoomUrl, catatan: form.catatan || undefined,
      });
    } else {
      result = await bulkRejectApplicants({ ids, alasan: form.alasan });
    }
    open.value = false;
    emit('done', result);
  } catch (error) {
    if (error.details) form.errors = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else form.error = error.message;
  } finally {
    form.saving = false;
  }
}
</script>

<template>
  <BaseDialog
    v-model:open="open"
    :title="isSchedule ? `Jadwalkan interview ${count} calon peserta PKL` : `Tolak ${count} calon peserta PKL`"
    :dirty="dirty && !form.saving"
  >
    <form
      class="flex flex-col gap-4"
      novalidate
      @submit.prevent="submit"
    >
      <p class="text-base text-teks">
        <template v-if="isSchedule">
          Semua calon peserta PKL di bawah menerima undangan dengan jadwal dan tautan Zoom yang sama, lalu berstatus Interview.
        </template>
        <template v-else>
          Alasan yang sama dikirim ke email setiap calon peserta PKL dan pemohonnya. Jadwal interview yang belum terlaksana dibatalkan.
        </template>
        <span
          v-if="skipped"
          class="mt-1 block text-sm text-teks-lembut"
        >
          {{ skipped }} calon peserta PKL terpilih yang sudah berstatus Interview tidak ikut dijadwalkan. Jadwal ulang dari detail calon peserta PKL.
        </span>
      </p>
      <ul
        class="max-h-40 overflow-y-auto rounded-md border border-garis px-3 py-2 text-sm text-teks"
        :aria-label="isSchedule ? 'Calon peserta PKL yang dijadwalkan' : 'Calon peserta PKL yang ditolak'"
      >
        <li
          v-for="a in applicants"
          :key="a.id"
          class="py-1"
        >
          <!-- Satu baris supaya tidak ada spasi sebelum koma (audit 2026-11-19). -->
          {{ a.nama }}<span class="text-teks-lembut">, {{ a.application.school.name }}</span>
        </li>
      </ul>
      <InlineAlert
        v-if="form.error"
        tone="bahaya"
      >
        {{ form.error }}
      </InlineAlert>
      <template v-if="isSchedule">
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseField
            v-slot="field"
            label="Tanggal interview"
            :error="form.errors.scheduledAt"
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
            label="Jam (WIB)"
          >
            <TextInput
              :id="field.id"
              v-model="form.jam"
              type="time"
              :described-by="field.describedBy"
            />
          </BaseField>
        </div>
        <BaseField
          v-slot="field"
          label="Tautan Zoom"
          :error="form.errors.zoomUrl"
        >
          <TextInput
            :id="field.id"
            v-model="form.zoomUrl"
            type="url"
            inputmode="url"
            placeholder="https://zoom.us/j/…"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-slot="field"
          label="Catatan untuk calon peserta PKL"
          optional
        >
          <TextArea
            :id="field.id"
            v-model="form.catatan"
            :rows="3"
            :described-by="field.describedBy"
          />
        </BaseField>
      </template>
      <BaseField
        v-else
        v-slot="field"
        label="Alasan penolakan"
        :error="form.errors.alasan"
      >
        <TextArea
          :id="field.id"
          v-model="form.alasan"
          :rows="3"
          :invalid="field.invalid"
          :described-by="field.describedBy"
        />
      </BaseField>
      <div class="flex flex-col-reverse gap-3 md:flex-row md:justify-end">
        <BaseButton
          variant="text"
          @click="open = false"
        >
          Batal
        </BaseButton>
        <BaseButton
          type="submit"
          :variant="isSchedule ? 'primary' : 'danger'"
          :loading="form.saving"
          :loading-text="isSchedule ? 'Mengirim undangan…' : 'Menyimpan…'"
        >
          {{ isSchedule ? `Simpan dan undang ${count} calon peserta PKL` : `Tolak ${count} calon peserta PKL` }}
        </BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
