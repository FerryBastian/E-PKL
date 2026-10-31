import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    // Own port (5173 and 5180 are taken by other local projects); strictPort stops Vite from
    // silently moving to another port. FRONTEND_PORT overrides.
    port: Number(process.env.FRONTEND_PORT) || 5190,
    strictPort: true,
    // API_PROXY_TARGET overrides the backend address, e.g. when the API runs on another port.
    proxy: { '/api/v1': { target: process.env.API_PROXY_TARGET || 'http://localhost:3010', changeOrigin: true, xfwd: true } },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.js'] },
});
