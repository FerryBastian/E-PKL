import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import * as authApi from '../api/auth';
import { setAccessToken, setCompanyHeader } from '../api/client';
import { readStoredCompany, storeCompany } from '../lib/active-company';

export const useAuthStore = defineStore('auth', () => {
  const user = ref(null);
  const ready = ref(false);
  let initPromise = null;
  let refreshPromise = null;

  const isAuthenticated = computed(() => Boolean(user.value));

  function applySession(session) {
    setAccessToken(session.accessToken);
    user.value = session.user;
  }

  function clear() {
    setAccessToken(null);
    user.value = null;
  }

  // Satu permintaan refresh untuk semua request yang kena 401 bersamaan. Saat sedang masuk, gagal pertama
  // dicoba sekali lagi karena tab lain mungkin baru saja merotasi cookie yang sama.
  function refreshSession() {
    if (!refreshPromise) {
      const attempts = user.value ? 2 : 1;
      refreshPromise = (async () => {
        for (let attempt = 1; attempt <= attempts; attempt += 1) {
          try {
            // null = belum ada sesi (204, pengunjung belum pernah masuk).
            const session = await authApi.refresh();
            if (!session) break;
            applySession(session);
            return true;
          } catch (error) {
            if (error.status !== 401 || attempt === attempts) break;
            await new Promise((resolve) => setTimeout(resolve, 300));
          }
        }
        clear();
        return false;
      })().finally(() => { refreshPromise = null; });
    }
    return refreshPromise;
  }

  // Memulihkan sesi dari cookie refresh saat aplikasi dibuka atau dimuat ulang.
  function init() {
    if (!initPromise) initPromise = refreshSession().finally(() => { ready.value = true; });
    return initPromise;
  }

  async function login(email, password) {
    applySession(await authApi.login(email, password));
  }

  // Atur ulang kata sandi langsung membuka sesi bila akunnya boleh masuk; hasil false berarti harus masuk manual.
  async function resetPassword(token, password) {
    const { data } = await authApi.resetPassword(token, password);
    if (!data) return false;
    applySession(data);
    return true;
  }

  // Memuat ulang profil sesi, mis. setelah pemohon menautkan instansinya.
  async function reloadProfile() {
    user.value = await authApi.me();
  }

  // Superadmin demo: sesi diganti menjadi milik akun lain (atau kembali ke akun sendiri).
  async function switchAccount(userId) {
    applySession(await authApi.switchAccount(userId));
  }

  async function logout() {
    try {
      await authApi.logout();
    } finally {
      clear();
    }
  }

  const hasRole = (...roles) => Boolean(user.value && roles.includes(user.value.role));

  // Perusahaan aktif (docs/multi-perusahaan.md): HRD dan Divisi memakai perusahaan akunnya; superadmin memakai pilihan yang
  // disimpan di perangkat, atau perusahaan pertama. Akun instansi tidak punya perusahaan aktif.
  const companies = computed(() => user.value?.companies ?? []);
  const activeCompany = computed(() => {
    if (!user.value) return null;
    if (user.value.role === 'admin') return companies.value.find((c) => c.kode === readStoredCompany()) ?? companies.value[0] ?? null;
    return user.value.company ?? null;
  });
  // flush 'sync': header terpasang sebelum request pertama setelah sesi dipulihkan. Tema diatur App.vue, karena halaman
  // publik memakai perusahaan dari alamatnya.
  watch(activeCompany, (company) => {
    setCompanyHeader(user.value?.role === 'admin' ? company?.kode ?? null : null);
  }, { immediate: true, flush: 'sync' });
  // Superadmin berganti perusahaan: semua data di layar milik perusahaan sebelumnya, jadi halaman dimuat ulang.
  function chooseCompany(kode) {
    if (kode === activeCompany.value?.kode) return;
    storeCompany(kode);
    window.location.reload();
  }

  return {
    user, ready, isAuthenticated, init, login, resetPassword, reloadProfile, logout, switchAccount, refreshSession, hasRole, companies, activeCompany, chooseCompany,
  };
});
