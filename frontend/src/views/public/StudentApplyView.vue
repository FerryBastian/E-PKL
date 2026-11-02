<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { forgotPassword } from '../../api/auth';
import { myProfile } from '../../api/my';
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
import { useAuthStore } from '../../stores/auth';
import { useCompanyStore } from '../../stores/company';

const route = useRoute();
const page = ref({ state: 'loading', quota: null, schools: [], message: '' });

// Siswa yang sudah masuk tidak perlu mengetik ulang datanya: formulir diisi dari pengajuan terakhir (GET /my/profile),
// dan email dikunci ke email akun supaya pengajuan baru tertaut ke akun yang sama.
const auth = useAuthStore();
const siswa = auth.hasRole('siswa') ? auth.user : null;
const form = reactive({ schoolId: null, nama: siswa?.name ?? '', majorId: null, nisnNim: '', email: siswa?.email ?? '', phone: '', surat: null });
const editing = ref(true);

function prefill(profile) {
  const has = (options, value) => options.some((o) => o.value === value);
  Object.assign(form, {
    nama: profile.nama ?? form.nama,
    email: profile.email,
    phone: profile.phone ?? '',
    nisnNim: profile.nisnNim ?? '',
    schoolId: has(page.value.schools, profile.schoolId) ? profile.schoolId : null,
    majorId: has(majors.value, profile.majorId) ? profile.majorId : null,
  });
  // Ringkasan hanya bila semua data selain jurusan sudah lengkap; sekolah yang MOU-nya habis harus dipilih ulang.
  editing.value = !(form.nama && form.phone && form.nisnNim && form.schoolId);
}

onMounted(async () => {
  try {
    const [quota, schools, profile] = await Promise.all([
      getQuota(Number(route.params.id)),
      publicSchools(),
      siswa ? myProfile().catch(() => null) : null,
    ]);
    page.value = { state: 'ready', quota, schools: schools.map((s) => ({ value: s.id, label: s.name })), message: '' };
    if (profile) prefill(profile);
  } catch (error) {
    page.value = { state: error.status === 404 ? 'closed' : 'error', quota: null, schools: [], message: error.message };
  }
});

const majors = computed(() => page.value.quota?.majors.map((m) => ({ value: m.id, label: m.name })) ?? []);
const ids = { schoolId: 'm-sekolah', nama: 'm-nama', majorId: 'm-jurusan', nisnNim: 'm-nisn', email: 'm-email', phone: 'm-hp', surat: 'm-surat', requestId: 'm-sekolah' };
const errors = ref({});
const formError = ref('');
const saving = ref(false);
const result = ref(null);
const company = useCompanyStore();
const submittedAt = ref('');
const schoolName = computed(() => page.value.schools.find((sc) => String(sc.value) === String(form.schoolId))?.label ?? '');
const printProof = () => window.print();

// Kirim ulang memakai alur lupa kata sandi; kata sandi tidak pernah ditampilkan atau dikirim.
const resend = reactive({ sending: false, message: '', error: '' });
async function resendAccountEmail() {
  Object.assign(resend, { sending: true, message: '', error: '' });
  try {
    await forgotPassword(result.value.email);
    resend.message = `Email Buat kata sandi dikirim ulang ke ${result.value.email}.`;
  } catch (error) {
    resend.error = error.message || 'Email tidak dapat dikirim ulang. Coba lagi beberapa saat lagi.';
  } finally {
    resend.sending = false;
  }
}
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
    if (error.details) {
      errors.value = Object.fromEntries(error.details.map((d) => [d.field, d.message]));
      // Galat pada data yang sedang diringkas: buka kembali field-nya supaya bisa diperbaiki.
      if (Object.keys(errors.value).some((field) => !['majorId', 'surat'].includes(field))) editing.value = true;
    } else {
      formError.value = error.message;
    }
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
      <InlineAlert
        v-if="result.akun === 'baru'"
        tone="info"
        :title="`Akun E-PKL dibuat untuk ${result.email}`"
        class="print:hidden"
      >
        <p>Buka email berjudul "Buat kata sandi akun E-PKL Anda", lalu buat kata sandi sendiri. Setelah itu Anda bisa masuk dan memantau semua pengajuan, jadwal interview, dan hasil seleksi di satu tempat. Tautannya hanya bisa dipakai sekali dan berlaku sementara.</p>
        <div class="mt-3 flex flex-col items-start gap-2">
          <BaseButton
            variant="secondary"
            :loading="resend.sending"
            loading-text="Mengirim…"
            @click="resendAccountEmail"
          >
            Kirim ulang email
          </BaseButton>
          <p
            v-if="resend.message || resend.error"
            class="text-sm"
            :class="resend.error ? 'text-bahaya' : 'text-teks'"
            :role="resend.error ? 'alert' : 'status'"
          >
            {{ resend.error || resend.message }}
          </p>
        </div>
      </InlineAlert>
      <InlineAlert
        v-else-if="result.akun === 'ada'"
        tone="info"
        title="Pengajuan ditambahkan ke akun E-PKL Anda"
        class="print:hidden"
      >
        <p>
          Email {{ result.email }} sudah punya akun siswa.
          <RouterLink
            :to="siswa ? { name: 'pengajuan-saya' } : { name: 'masuk', query: { redirect: '/pengajuan-saya' } }"
            class="text-primer underline underline-offset-2"
          >{{ siswa ? 'Buka Pengajuan saya' : 'Masuk untuk memantaunya' }}</RouterLink>.
        </p>
      </InlineAlert>
      <div class="flex flex-col gap-2 sm:flex-row print:hidden">
        <BaseButton @click="printProof">
          Cetak atau simpan PDF
        </BaseButton>
        <RouterLink
          :to="siswa ? { name: 'kuota' } : { name: 'beranda-publik', hash: '#lowongan' }"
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
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-semibold">
            Data diri
          </h2>
          <BaseButton
            v-if="!editing"
            variant="text"
            @click="editing = true"
          >
            Ubah data
          </BaseButton>
        </div>
        <template v-if="!editing">
          <p class="text-sm text-teks-lembut">
            Diisi dari pengajuan terakhir Anda. Periksa lagi sebelum mengirim.
          </p>
          <dl class="grid gap-x-6 gap-y-2 text-base sm:grid-cols-[9rem_1fr]">
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Nama
            </dt>
            <dd>{{ form.nama }}</dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Asal sekolah
            </dt>
            <dd>{{ schoolName }}</dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              NISN atau NIM
            </dt>
            <dd class="font-mono">
              {{ form.nisnNim }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Email
            </dt>
            <dd class="break-all">
              {{ form.email }}
            </dd>
            <dt class="text-sm text-teks-lembut sm:pt-0.5">
              Nomor HP
            </dt>
            <dd class="tabular-nums">
              {{ form.phone }}
            </dd>
          </dl>
        </template>
        <BaseField
          v-if="editing"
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
          v-if="editing"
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
          v-if="editing"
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
          {{ editing ? 'Kontak dan surat' : 'Surat pengajuan' }}
        </h2>
        <BaseField
          v-if="editing"
          :id="ids.email"
          v-slot="field"
          label="Email aktif"
          :hint="siswa ? 'Email akun E-PKL Anda. Pengajuan ini tampil di Pengajuan saya.' : 'Undangan interview, status seleksi, dan surat balasan dikirim ke email ini.'"
          :error="errors.email"
        >
          <TextInput
            :id="field.id"
            v-model="form.email"
            type="email"
            inputmode="email"
            autocomplete="email"
            :readonly="Boolean(siswa)"
            class="read-only:bg-permukaan-2 read-only:text-teks-lembut"
            :invalid="field.invalid"
            :described-by="field.describedBy"
          />
        </BaseField>
        <BaseField
          v-if="editing"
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
