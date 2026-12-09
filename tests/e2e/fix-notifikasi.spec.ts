import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

const belum = (page: Page) => page.locator('#konten').getByText('(belum dibaca)');
// Lonceng notifikasi kini di header kanan, bukan lagi item sidebar.
const lonceng = (page: Page) => page.getByRole('banner').getByRole('link', { name: /^Notifikasi/ });

test('FIX-09 (NTF-05): klik ganda "Tandai semua dibaca" = 1 permintaan, tanpa sisa label', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  await page.goto('/notifikasi');
  expect(await belum(page).count()).toBeGreaterThanOrEqual(2);
  let permintaan = 0;
  page.on('request', (r) => r.url().includes('/api/aksi/notifikasi.baca') && permintaan++);
  await page.getByRole('button', { name: 'Tandai semua dibaca' }).dblclick();
  const tombol = page.locator('#konten').getByRole('button', { name: 'Tidak ada notifikasi baru' });
  await expect(tombol).toBeDisabled();
  await expect(belum(page)).toHaveCount(0);
  await expect(page.locator('#konten').getByRole('button', { name: 'Tandai dibaca' })).toHaveCount(0);
  expect(permintaan).toBe(1);
  await expect(lonceng(page)).toHaveAttribute('aria-label', 'Notifikasi');
  await page.reload();
  await expect(belum(page)).toHaveCount(0);
});

test('FIX-10 (NTF-06): offline → toast galat + Coba lagi, tanpa perubahan palsu', async ({ page, context }) => {
  await masuk(page, AKUN.KADEPT_QC);
  await page.goto('/notifikasi');
  const awal = await belum(page).count();
  expect(awal).toBeGreaterThanOrEqual(1);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Tandai semua dibaca' }).click();
  const toast = page.getByRole('status').filter({ hasText: 'Gagal menandai dibaca. Periksa koneksi lalu coba lagi.' });
  await expect(toast).toBeVisible();
  await expect(belum(page)).toHaveCount(awal);
  await expect(page.getByRole('button', { name: 'Tandai semua dibaca' })).toBeEnabled();
  await context.setOffline(false);
  await toast.getByRole('button', { name: 'Coba lagi' }).click();
  await expect(belum(page)).toHaveCount(0);
  await expect(page.getByText('Semua notifikasi ditandai dibaca').first()).toBeVisible();
});

test('FIX-10: server menolak → status item tetap belum dibaca', async ({ page }) => {
  await masuk(page, AKUN.LEADER_QC);
  await page.goto('/notifikasi');
  const awal = await belum(page).count();
  test.skip(awal === 0, 'tidak ada notifikasi belum dibaca');
  await page.route('**/api/aksi/notifikasi.baca', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false,"error":"x"}' }));
  await page.getByRole('button', { name: 'Tandai semua dibaca' }).click();
  await expect(page.getByText('Gagal menandai dibaca. Periksa koneksi lalu coba lagi.').first()).toBeVisible();
  await expect(belum(page)).toHaveCount(awal);
});
