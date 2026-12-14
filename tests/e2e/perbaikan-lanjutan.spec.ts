import { expect, test } from '@playwright/test';
import { foto } from './alur';
import { AKUN, masuk } from './bantu';

/**
 * Perbaikan lanjutan (2):
 * 1. "Bukti Foto/Video" kosong menampilkan nomor 4, bukan centang.
 * 2. Sidebar mode gelap tidak lagi menyatu dengan latar halaman.
 * 3. Keluar tanpa sesi (sudah habis / tombol ditekan dua kali) tidak lagi
 *    menampilkan JSON 401 mentah.
 */

test('Bukti Foto/Video: nomor 4 saat kosong, centang setelah ada berkas', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const no4 = page.locator('#bagian-3 span').first();
  await expect(no4).toHaveText('4');
  await expect(no4).toHaveClass(/bg-accent/);
  await expect(no4.getByLabel('Lengkap')).toHaveCount(0);

  await page.getByTestId('FOTO_BEFORE-galeri').setInputFiles(foto());
  await expect(page.getByLabel('Selesai diunggah')).toBeVisible();
  await expect(no4.getByLabel('Lengkap')).toBeVisible();
  await expect(no4).toHaveClass(/bg-status-completed-soft/);
});

test.describe('sidebar desktop', () => {
  const sidebar = (page: import('@playwright/test').Page) => page.locator('aside').filter({ has: page.getByText('Putra Hatim Mandiri') });

  test('mode gelap: navy logo yang lebih terang dari latar, dengan garis tepi', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('phm-tema', 'gelap'));
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/dashboard');
    const s = sidebar(page);
    await expect(s).toHaveCSS('background-image', /rgb\(27, 30, 90\).*rgb\(39, 43, 124\)/);
    // Garis tepi kanan (bayangan dalam 1 px) + bayangan luar.
    await expect(s).toHaveCSS('box-shadow', /inset/);
  });

  test('mode terang tidak berubah', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('phm-tema', 'terang'));
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/dashboard');
    const s = sidebar(page);
    await expect(s).toHaveCSS('background-image', /rgb\(20, 27, 77\).*rgb\(27, 37, 96\).*rgb\(34, 48, 122\)/);
    await expect(s).toHaveCSS('box-shadow', 'none');
  });
});

test.describe('keluar', () => {
  test('POST tanpa sesi diarahkan ke /masuk, bukan JSON 401', async ({ request }) => {
    const r = await request.post('/api/auth/keluar', { maxRedirects: 0 });
    expect(r.status()).toBe(303);
    expect(r.headers()['location']).toBe('/masuk');
  });

  test('membuka /api/auth/keluar langsung (GET) diarahkan ke /masuk', async ({ request }) => {
    const r = await request.get('/api/auth/keluar', { maxRedirects: 0 });
    expect(r.status()).toBe(303);
    expect(r.headers()['location']).toBe('/masuk');
  });

  test('sesi sudah habis saat menekan Keluar: tetap mendarat di halaman masuk', async ({ page }) => {
    await masuk(page, AKUN.LEADER);
    await page.getByRole('button', { name: /^Profil / }).first().click();
    await page.getByRole('button', { name: 'Keluar' }).first().click();
    const d = page.getByRole('dialog', { name: 'Keluar dari PHM-ONE?' });
    await expect(d).toBeVisible();
    // Sesi hilang di tengah jalan (habis masa berlaku / sudah keluar di tab lain).
    await page.context().clearCookies();
    await d.getByRole('button', { name: 'Keluar' }).click();
    await expect(page).toHaveURL(/\/masuk$/);
    await expect(page.locator('body')).not.toContainText('Sesi berakhir. Silakan masuk lagi.');
    await expect(page.locator('#nik')).toBeVisible();
  });

  test('membuka /api/auth/keluar saat masih masuk: kembali ke beranda, sesi tetap', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/api/auth/keluar');
    await expect(page).not.toHaveURL(/\/api\/auth\/keluar|\/masuk/);
    expect((await page.context().cookies()).find((x) => x.name === 'phm_sesi')).toBeDefined();
  });
});
