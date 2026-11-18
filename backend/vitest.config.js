import 'dotenv/config';
import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Test memakai database terpisah (nama database + "_test") yang di-reset sebelum test berjalan.
const testUrl = new URL(process.env.DATABASE_URL);
testUrl.pathname = `${testUrl.pathname}_test`;

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/global-setup.js',
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testUrl.toString(),
      JOBS_ENABLED: 'false',
      // Saklar pengiriman di .env pengembang tidak boleh mengubah perilaku test; test saklar menyalakannya sendiri.
      MESSAGING_PAUSED: 'false',
      SMTP_HOST: '',
      // Test tidak boleh memakai GOWA dari .env: nomor contoh di test bisa milik orang sungguhan.
      GOWA_BASE_URL: '',
      GOWA_BASIC_AUTH: '',
      GOWA_DEVICE_ID: '',
      STORAGE_PATH: path.join(os.tmpdir(), `epkl-test-storage-${process.pid}`),
      JWT_SECRET: 'test-secret-yang-panjangnya-lebih-dari-tiga-puluh-dua-karakter',
      DATA_ENCRYPTION_KEY: 'kunci-enkripsi-uji-yang-panjangnya-lebih-dari-32-karakter',
      APP_BASE_URL: 'http://localhost:5190',
      FRONTEND_ORIGIN: 'http://localhost:5190',
      // Login karyawan DBIS mode mock (dbis.mock-employees.js).
      DBIS_MODE: 'mock',
      DBIS_MOCK_PASSWORD: 'sandi-karyawan-uji',
    },
  },
});
