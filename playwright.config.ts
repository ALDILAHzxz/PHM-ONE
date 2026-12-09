import { defineConfig, devices } from '@playwright/test';

/** `PW_PORT` dipakai bila 3100 sedang dipegang server lain di mesin ini. */
const PORT = Number(process.env.PW_PORT ?? 3100);

/** Memakai build produksi. Browser: Edge bawaan Windows; ganti lewat PW_CHANNEL. */
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL ?? 'msedge',
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    trace: 'retain-on-failure',
    // Bawaan: gerak dikurangi. Angka KPI dan grafik langsung berada di nilai
    // akhirnya, jadi tes yang membaca angka tidak pernah menangkapnya di
    // tengah hitung-naik. Tes yang memang menguji animasi memakai
    // `test.use({ reducedMotion: 'no-preference' })` sendiri.
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL ?? 'msedge', viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/masuk`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DEMO_MODE: 'true', NEXT_PUBLIC_FEATURE_MANUFAKTUR: 'false' },
  },
});
