<script setup>
import { onMounted } from 'vue';
import BaseButton from '../../components/BaseButton.vue';
import { formatNumber } from '../../lib/format';
import { useCompanyStore } from '../../stores/company';

// Beranda portal (docs/multi-perusahaan.md): E-PKL dipakai DTECH dan BMI, jadi pengunjung memilih perusahaan dulu, lalu
// melihat lowongan dan alur pendaftarannya di /dtech atau /bmi. Setiap panel memakai warna perusahaannya sendiri.
const company = useCompanyStore();
onMounted(company.loadCompanies);
const retry = () => {
  company.companies = { state: 'idle', items: [] };
  company.loadCompanies();
};
const openText = (n) => (n ? `${formatNumber(n)} lowongan dibuka` : 'Belum ada lowongan dibuka');
</script>

<template>
  <section
    class="on-nav bg-nav text-nav-teks md:min-h-[calc(100dvh-4rem)]"
    aria-labelledby="judul-pilih"
  >
    <div class="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 md:px-6 md:py-16 lg:px-8 lg:py-20">
      <div class="max-w-2xl">
        <h1
          id="judul-pilih"
          class="text-4xl font-extrabold leading-[1.08] text-white max-md:text-3xl sm:text-5xl"
        >
          Praktik Kerja Lapangan
        </h1>
        <p class="mt-5 text-lg text-nav-lembut max-md:mt-3 max-md:text-base">
          Untuk siswa SMK dan mahasiswa. <strong class="font-semibold text-white">Pendaftaran dilakukan oleh sekolah atau kampus.</strong>
          Pilih perusahaan untuk melihat lowongan, periode, dan cara mendaftarnya.
        </p>
      </div>

      <p
        v-if="company.companies.state === 'loading' || company.companies.state === 'idle'"
        role="status"
        class="text-base text-nav-lembut"
      >
        Memuat perusahaan…
      </p>
      <div
        v-else-if="company.companies.state === 'error'"
        role="alert"
        class="flex flex-col items-start gap-3 rounded-lg bg-nav-panel p-5"
      >
        <p class="text-base text-white">
          Daftar perusahaan tidak dapat dimuat. Periksa koneksi lalu coba lagi.
        </p>
        <BaseButton
          variant="secondary"
          @click="retry"
        >
          Coba lagi
        </BaseButton>
      </div>
      <ul
        v-else
        class="grid gap-4 md:grid-cols-2 lg:gap-6"
      >
        <!-- Atribut perusahaan di li, .on-nav di anaknya: token BMI tidak berlayer, jadi di elemen yang sama ia akan menimpa
             penggantian warna tombol oleh .on-nav. -->
        <li
          v-for="c in company.companies.items"
          :key="c.kode"
          :data-perusahaan="c.kode"
          class="flex"
        >
          <div class="on-nav flex w-full flex-col gap-6 rounded-xl border border-nav-panel bg-nav p-6 text-nav-teks md:p-8">
            <div class="flex flex-col gap-1">
              <p class="text-sm font-semibold tracking-wide text-nav-lembut">
                {{ c.namaSingkat }}
              </p>
              <h2 class="text-2xl font-bold text-white md:text-3xl">
                {{ c.nama }}
              </h2>
              <p
                v-if="c.kota"
                class="text-base text-nav-lembut"
              >
                {{ c.kota }}
              </p>
            </div>
            <p class="text-lg font-semibold tabular-nums text-white">
              {{ openText(c.lowonganDibuka) }}
            </p>
            <RouterLink
              :to="{ name: 'beranda-perusahaan', params: { perusahaan: c.kode } }"
              class="mt-auto inline-flex h-12 items-center justify-center self-start rounded-full bg-primer px-6 text-base font-semibold text-di-primer transition-colors duration-150 hover:bg-primer-hover max-sm:self-stretch"
            >
              Lihat lowongan {{ c.namaSingkat }}
            </RouterLink>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>
