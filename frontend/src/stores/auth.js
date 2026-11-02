import { defineStore } from 'pinia';
import { computed, ref } from 'vue';
import * as authApi from '../api/auth';
import { setAccessToken } from '../api/client';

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
            applySession(await authApi.refresh());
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

  return { user, ready, isAuthenticated, init, login, resetPassword, reloadProfile, logout, switchAccount, refreshSession, hasRole };
});
