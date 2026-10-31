import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import App from './App.vue';
import { setRefreshHandler } from './api/client';
import router from './router';
import { useAuthStore } from './stores/auth';
import { useThemeStore } from './stores/theme';
import './assets/main.css';

const app = createApp(App).use(createPinia()).use(router);

useThemeStore().apply();

// Jika sesi tidak bisa diperbarui di tengah pemakaian, arahkan ke halaman masuk dan kembalikan ke halaman semula setelahnya.
const auth = useAuthStore();
setRefreshHandler(async () => {
  const wasSignedIn = auth.isAuthenticated;
  const ok = await auth.refreshSession();
  if (!ok && wasSignedIn) {
    router.push({ name: 'masuk', query: { alasan: 'sesi', redirect: router.currentRoute.value.fullPath } });
  }
  return ok;
});

app.mount('#app');
