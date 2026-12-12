import { defineConfig, devices } from '@playwright/test';

// Konfigurasi sementara untuk verifikasi revisi desain: memakai server yang
// sudah berjalan di 3210 (build .next-rev).
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3210',
    channel: 'msedge',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'], channel: 'msedge', viewport: { width: 1440, height: 900 } } }],
});
