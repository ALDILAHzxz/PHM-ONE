/**
 * Regresi revisi narasumber 2026-12: "garis chart putus".
 *
 * Penyebab lama: garis tren memakai `pathLength="1"` + `stroke-dasharray`
 * yang tetap terpasang sesudah animasi, digabung `vector-effect:
 * non-scaling-stroke`. Chromium lalu menggambar hanya sebagian garis, dan
 * panjang bagian yang hilang berubah setiap kali lebar grafik berubah.
 *
 * Tes ini sengaja menyalakan gerak (bawaan konfigurasi `reduce` justru
 * melewati animasi, jadi tidak akan menangkap kerusakan ini) dan memeriksa
 * tiga keadaan yang disebut di spesifikasi: sesudah animasi (~2,5 detik),
 * sesudah ukuran jendela berubah, dan sesudah kembali dari halaman lain.
 */
import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

test.use({ reducedMotion: 'no-preference', viewport: { width: 1440, height: 900 } });

/** Elemen data grafik yang masih memakai pola putus-putus. Harus kosong. */
const garisPutus = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('main svg polyline, main svg path, main svg circle, main svg line')]
      .map((el) => ({ tag: el.tagName, dash: getComputedStyle(el).strokeDasharray }))
      .filter((d) => d.dash && d.dash !== 'none'),
  );

/** Gaya tirai animasi yang tertinggal sesudah grafik selesai. Harus nol. */
const tiraiTersisa = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-grafik] *')].filter((el) => {
      const g = getComputedStyle(el);
      return g.clipPath !== 'none' || (g.maskImage && g.maskImage !== 'none');
    }).length,
  );

/** Gulir sampai setiap grafik di halaman pernah terlihat. */
async function lihatSemuaGrafik(page: Page) {
  const n = await page.locator('[data-grafik]').count();
  for (let i = 0; i < n; i += 1) await page.locator('[data-grafik]').nth(i).scrollIntoViewIfNeeded();
  await page.waitForTimeout(2_500);
  for (let i = 0; i < n; i += 1) {
    await expect(page.locator('[data-grafik]').nth(i)).toHaveAttribute('data-grafik', 'selesai');
  }
  return n;
}

async function utuh(page: Page) {
  expect(await garisPutus(page), 'garis data masih memakai stroke-dasharray').toEqual([]);
  expect(await tiraiTersisa(page), 'clip-path/mask animasi masih terpasang').toBe(0);
}

test('grafik dashboard utuh sesudah animasi, resize, dan kembali dari halaman lain', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  expect(await lihatSemuaGrafik(page)).toBeGreaterThanOrEqual(4);
  await utuh(page);

  // Satu garis utuh, bukan potongan-potongan.
  const tren = page.getByRole('figure', { name: /Tren laporan masuk/ });
  await expect(tren.locator('polyline')).toHaveCount(1);

  await page.setViewportSize({ width: 1024, height: 900 });
  await page.waitForTimeout(500);
  await utuh(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await utuh(page);
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto('/reports');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/dashboard/);
  await lihatSemuaGrafik(page);
  await utuh(page);
});

test('grafik analysis dan MPR utuh sesudah animasi', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  for (const url of ['/analysis', '/mpr']) {
    await page.goto(url);
    await lihatSemuaGrafik(page);
    await utuh(page);
  }
});
