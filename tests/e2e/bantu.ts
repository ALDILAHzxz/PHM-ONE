import { expect, type APIResponse, type Page } from '@playwright/test';

export const AKUN = {
  KARYAWAN: 'PHM-KRY-001',
  LEADER: 'PHM-LDR-001',
  KADEPT: 'PHM-KDP-001',
  LEADER_QC: 'PHM-LDR-002',
  KADEPT_QC: 'PHM-KDP-002',
  LEADER_PUR: 'PHM-LDR-003',
  KADEPT_ENG: 'PHM-KDP-003',
  PIMPINAN: 'PHM-PMP-001',
  ADMIN: 'PHM-ADM-001',
  LEADER_MTC: 'PHM-LDR-004',
} as const;

/** Masuk lewat form sungguhan; tur login pertama dilewati. */
export async function masuk(page: Page, nik: string, { biarkanTur = false } = {}) {
  await page.context().clearCookies();
  await page.goto('/masuk');
  await page.getByLabel('NIK', { exact: true }).fill(nik);
  await page.getByLabel('Kata sandi', { exact: true }).fill('demo1234');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (!biarkanTur) await lewatiTur(page);
}

export async function lewatiTur(page: Page) {
  const r = await aksi(page, 'tur.selesai');
  expect(r.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Panggil aksi tulis memakai sesi halaman, seperti lewat devtools. */
export function aksi(page: Page, nama: string, isi: unknown = {}): Promise<APIResponse> {
  return page.request.post(`/api/aksi/${nama}`, { data: isi as Record<string, unknown> });
}

/** Tidak ada gulir horizontal halaman. */
export async function tanpaGulirHorizontal(page: Page) {
  const lebih = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(lebih, `gulir horizontal di ${page.url()}`).toBeLessThanOrEqual(0);
}
