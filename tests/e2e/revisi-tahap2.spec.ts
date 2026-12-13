import { expect, test, type Page } from '@playwright/test';
import { submittedLabel } from '../../src/lib/date/days';
import { AKUN, masuk } from './bantu';

/**
 * Revisi fitur tahap 2. Jam BROWSER dikunci ke 13 Des 2026 (aturan uji).
 * Data demo dibangkitkan relatif terhadap tanggal server, jadi tes membaca
 * nomor/tanggal dari halaman, bukan menebak nomor DPR tertentu.
 */
const SEKARANG = new Date('2026-12-13T10:00:00+07:00');

async function kunciJam(page: Page) {
  await page.clock.setFixedTime(SEKARANG);
}

test.describe('Revisi 1a — "umur" diganti "Disubmit"', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('kartu di Dashboard, Problem Report, Arsip, dan My Problem memakai label Disubmit', async ({ page }) => {
    await kunciJam(page);
    await masuk(page, AKUN.KARYAWAN);
    for (const url of ['/dashboard', '/reports', '/reports?arsip=1', '/my-problem']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const main = page.locator('main');
      await expect(main).not.toContainText(/umur \d/i);
      const label = main.locator('[data-kartu] time[data-umur]');
      const n = await label.count();
      expect(n, `kartu dengan label di ${url}`).toBeGreaterThan(0);
      for (let i = 0; i < n; i += 1) {
        const t = label.nth(i);
        const iso = (await t.getAttribute('datetime'))!;
        await expect(t, `${url} kartu ${i}`).toHaveText(submittedLabel(iso, SEKARANG));
        await expect(t).toHaveAttribute('title', /^Disubmit \d+ \w+ 2026, \d{2}\.\d{2} WIB$/);
      }
    }
  });

  test('laporan COMPLETED tetap menampilkan hari sejak disubmit', async ({ page }) => {
    await kunciJam(page);
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/my-problem?status=COMPLETED');
    const kartu = page.locator('[data-kartu]').first();
    await expect(kartu).toContainText('COMPLETED');
    await expect(kartu.locator('time[data-umur]')).toHaveText(/^Disubmit (hari ini|kemarin|\d+ hari yang lalu)$/);
  });
});

test.describe('Revisi 1b — bar bawah mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const warna = (page: Page) =>
    page.getByRole('navigation', { name: 'Menu bawah' }).evaluate((n) => {
      const aktif = n.querySelector('a[aria-current="page"]') as HTMLElement;
      const pasif = [...n.querySelectorAll('a:not([aria-current])')].find((a) => !a.querySelector('.size-14')) as HTMLElement;
      const garis = aktif.querySelector('span[aria-hidden].absolute') as HTMLElement;
      const pil = aktif.querySelector('span.rounded-pil') as HTMLElement;
      return {
        bg: getComputedStyle(n).backgroundColor,
        tinggi: Math.round(n.getBoundingClientRect().height),
        aktif: getComputedStyle(aktif).color,
        pasif: getComputedStyle(pasif).color,
        garis: getComputedStyle(garis).backgroundColor,
        tebalGaris: getComputedStyle(garis).height,
        pil: getComputedStyle(pil).backgroundColor,
      };
    });

  test('terang: navy, aktif putih dengan garis dan pil putih', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.evaluate(() => { localStorage.setItem('phm-tema', 'terang'); });
    await page.reload();
    const w = await warna(page);
    expect(w).toMatchObject({
      bg: 'rgb(44, 44, 99)', aktif: 'rgb(255, 255, 255)', pasif: 'rgb(201, 205, 235)',
      garis: 'rgb(255, 255, 255)', tebalGaris: '3px', pil: 'rgba(255, 255, 255, 0.12)', tinggi: 65,
    });
  });

  test('gelap: charcoal netral (bukan navy), indikator merah terang', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.evaluate(() => { localStorage.setItem('phm-tema', 'gelap'); });
    await page.reload();
    const w = await warna(page);
    expect(w).toMatchObject({
      bg: 'rgb(26, 29, 39)', aktif: 'rgb(255, 255, 255)', pasif: 'rgb(170, 176, 196)',
      garis: 'rgb(255, 77, 88)', tebalGaris: '3px', tinggi: 65,
    });
  });
});
