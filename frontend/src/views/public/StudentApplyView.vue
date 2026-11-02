<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { applyAsStudent, getQuota, publicSchools } from '../../api/public';
import BaseButton from '../../components/BaseButton.vue';
import BaseField from '../../components/BaseField.vue';
import DocNumber from '../../components/DocNumber.vue';
import ErrorSummary from '../../components/ErrorSummary.vue';
import InlineAlert from '../../components/InlineAlert.vue';
import LocalFileField from '../../components/LocalFileField.vue';
import SelectInput from '../../components/SelectInput.vue';
import StateMessage from '../../components/StateMessage.vue';
import TextInput from '../../components/TextInput.vue';
import { buttonClasses } from '../../components/button-classes';
import { formatDateLong, formatDateTime, formatPeriod } from '../../lib/format';
import { useCompanyStore } from '../../stores/company';

const route = useRoute();
const page = ref({ state: 'loading', quota: null, schools: [], message: '' });

onMounted(async () => {
  try {
    const [quota, schools] = await Promise.all([getQuota(Number(route.params.id)), publicSchools()]);
    page.value = { state: 'ready', quota, schools: schools.map((s) => ({ value: s.id, label: s.name })), message: '' };
  } catch (error) {
    page.value = { state: error.status === 404 ? 'closed' : 'error', quota: null, schools: [], message: error.message };
  }
});

const majors = computed(() => page.value.quota?.majors.map((m) => ({ value: m.id, label: m.name })) ?? []);
const form = reactive({ schoolId: null, nama: '', majorId: null, nisnNim: '', email: '', phone: '', surat: null });
const ids = { schoolId: 'm-sekolah', nama: 'm-nama', majorId: 'm-jurusan', nisnNim: 'm-nisn', email: 'm-email', phone: 'm-hp', surat: 'm-surat', requestId: 'm-sekolah' };
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const result = ref(null);
const company = useCompanyStore();
const submittedAt = ref('');
const schoolName = computed(() => page.value.schools.find((sc) => String(sc.value) === String(form.schoolId))?.label ?? '');
const printProof = () => window.print();
const summary = computed(() => Object.entries(errors.value).map(([field, message]) => ({ id: ids[field] ?? 'm-nama', message })));

// Pesan "surat belum diunggah" hilang begitu file dipilih, supaya tidak terlihat seperti file ditolak.
watch(() => form.surat, (file) => {
  if (file && errors.value.surat) {
    errors.value = Object.fromEntries(Object.entries(errors.value).filter(([field]) => field !== 'surat'));
  }
});

async function submit() {
  errors.value = {};
  formError.value = '';
  saving.value = true;
  try {
    const { surat, ...fields } = form;
    const { data, message } = await applyAsStudent({ ...fields, requestId: page.value.quota.id }, surat);
    result.value = { ...data, message };
    submittedAt.value = formatDateTime(new Date().toISOString());
    window.scrollTo({ top: 0 });
  } catch (error) {
    if (error.details) errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
    else formError.value = error.message;
  } finally {
    saving.value = false;
  }
}
</script>

<template>
  <div class="max-w-xl">
    <StateMessage
      v-if="page.state === 'loading'"
      kind="loading"
      message="Memuat formulir pendaftaran…"
    />
    <template v-else-if="page.state !== 'ready'">
      <InlineAlert tone="bahaya">
        {{ page.state === 'closed' ? 'Kuota ini sudah ditutup atau tidak ditemukan. Pilih kuota lain yang masih dibuka.' : 'Formulir tidak dapat dimuat. Periksa koneksi lalu muat ulang halaman.' }}
      </InlineAlert>
      <RouterLink
        :to="{ name: 'beranda-publik', hash: '#lowongan' }"
        :class="[buttonClasses('secondary'), 'mt-6']"
      >
        Lihat lowongan yang dibuka
      </RouterLink>
    </template>

    <section
      v-else-if="result"
      class="flex flex-col gap-4"
    >
      <InlineAlert
        tone="sukses"
        title="Pengajuan terkirim"
        class="print:hidden"
      >
        {{ result.message }}
      </InlineAlert>
      <!-- Bukti pendaftaran: satu-satunya bagian yang ikut tercetak (DESIGN.md bagian 5). -->
      <article
        class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6 print:border-teks"
        aria-labelledby="judul-bukti"
      >
        <header class="flex flex-col gap-1 border-b border-garis pb-3">
          <p class="text-sm text-teks-lembut">
            E-PKL {{ company.profile.name }}
          </p>
          <h2
            id="judul-bukti"
            class="text-lg font-semibold"
          >
            Bukti pendaftaran PKL
          </h2>
        </header>
        <div>
          <p class="text-sm text-teks-lembut">
            Nomor registrasi
          </p>
          <DocNumber :value="result.noRegistrasiPeserta" />
        </div>
        <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[9rem_1fr]">
          <dt class="text-teks-lembut">
            Nama
          </dt>
          <dd>{{ form.nama }}</dd>
          <dt class="text-teks-lembut">
            Asal sekolah
          </dt>
          <dd>{{ schoolName }}</dd>
          <dt class="text-teks-lembut">
            Penempatan
          </dt>
          <dd>{{ page.quota.division.name }}{{ page.quota.workshop ? `, ${page.quota.workshop.name}` : '' }}</dd>
          <dt class="text-teks-lembut">
            Periode PKL
          </dt>
          <dd class="tabular-nums">
            {{ formatPeriod(page.quota.periodeMulai, page.quota.periodeSelesai) }}
          </dd>
          <dt class="text-teks-lembut">
            Email
          </dt>
          <dd class="break-all">
            {{ result.email }}
          </dd>
          <dt class="text-teks-lembut">
            Didaftarkan
          </dt>
          <dd class="tabular-nums">
            {{ submittedAt }}
          </dd>
        </dl>
        <p class="max-w-prose text-sm text-teks">
          Simpan nomor ini dan sebutkan setiap kali menghubungi HRD. Undangan interview dan hasil seleksi dikirim ke email di atas. Jika email belum masuk dalam beberapa menit, periksa folder spam.
        </p>
      </article>
      <div class="flex flex-col gap-2 sm:flex-row print:hidden">
        <BaseButton @click="printProof">
          Cetak atau simpan PDF
        </BaseButton>
        <RouterLink
          :to="{ name: 'beranda-publik', hash: '#lowongan' }"
          :class="buttonClasses('secondary')"
        >
          Kembali ke lowongan
        </RouterLink>
      </div>
    </section>

    <form
      v-else
      class="flex flex-col gap-6"
      novalidate
      @submit.prevent="submit"
    >
      <section class="flex flex-col gap-1 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <h2 class="text-lg font-semibold">
          {{ page.quota.division.name }}{{ page.quota.workshop ? `, ${page.quota.workshop.name}` : '' }}
        </h2>
        <p class="text-base tabular-nums text-teks-lembut">
          {{ formatPeriod(page.quota.periodeMulai, page.quota.periodeSelesai) }}
        </p>
        <p class="text-base tabular-nums text-teks">
          Daftar sampai {{ formatDateLong(page.quota.batasPendaftaran) }}
        </p>
      </section>

      <ErrorSummary :errors="summary" />
      <InlineAlert
        v-if="formError"
        tone="bahaya"
      >
        {{ formError }}
      </InlineAlert>

      <section class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <h2 class="text-lg font-semibold">
          Data diri
        </h2>
        <BaseField
          :id="ids.nama"
          v-slot="field"
          label="Nama lengkap"
          hint="Sesuai kartu pelajar atau KTM."
          :error="errors.nama"
        >
          <TextInput
            :id="field.id"
            v-model="form.nama"
            autocomplete="name"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.schoolId"
          v-slot="field"
          label="Asal sekolah atau kampus"
          hint="Hanya sekolah yang memiliki MOU aktif dengan perusahaan yang bisa dipilih."
          :error="errors.schoolId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.schoolId"
            :options="page.schools"
            placeholder="Pilih sekolah"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.majorId"
          v-slot="field"
          label="Jurusan"
          :error="errors.majorId"
        >
          <SelectInput
            :id="field.id"
            v-model="form.majorId"
            :options="majors"
            placeholder="Pilih jurusan"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.nisnNim"
          v-slot="field"
          label="NISN atau NIM"
          :error="errors.nisnNim"
        >
          <TextInput
            :id="field.id"
            v-model="form.nisnNim"
            inputmode="numeric"
            autocomplete="off"
            class="font-mono"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
      </section>

      <section class="flex flex-col gap-4 rounded-lg border border-garis bg-permukaan p-4 md:p-6">
        <h2 class="text-lg font-semibold">
          Kontak dan surat
        </h2>
        <BaseField
          :id="ids.email"
          v-slot="field"
          label="Email aktif"
          hint="Undangan interview, status seleksi, dan surat balasan dikirim ke email ini."
          :error="errors.email"
        >
          <TextInput
            :id="field.id"
            v-model="form.email"
            type="email"
            inputmode="email"
            autocomplete="email"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          :id="ids.phone"
          v-slot="field"
          label="Nomor HP atau WhatsApp"
          :error="errors.phone"
        >
          <TextInput
            :id="field.id"
            v-model="form.phone"
            type="tel"
            inputmode="tel"
            autocomplete="tel"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <LocalFileField
          :id="ids.surat"
          v-model="form.surat"
          label="Surat pengajuan dari sekolah atau kampus"
          :error="errors.surat"
        />
      </section>

      <BaseButton
        type="submit"
        :loading="saving"
        loading-text="Mengirim pengajuan…"
        block
      >
        Kirim pengajuan
      </BaseButton>
    </form>
  </div>
</template>
