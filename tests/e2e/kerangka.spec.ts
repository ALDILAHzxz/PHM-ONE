/**
 * Kontrol kerangka aplikasi: tombol tema di header, ciut/buka sidebar, dan
 * drawer profil.
 *
 * Ketiganya baru dan tidak tersentuh suite lain, padahal semuanya menyimpan
 * keadaan ke `localStorage` dan dibaca kembali oleh skrip di `<head>`. Yang
 * mudah rusak di sana: keadaan tersimpan tapi tidak dibaca ulang, atau drawer
 * yang tidak bisa ditutup sehingga halaman di belakangnya terkunci.
 */
import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

const gelap = (page: Page) => page.evaluate(() => document.documentElement.classList.contains('dark'));
const simpanan = (page: Page, k: string) => page.evaluate((kunci) => localStorage.getItem(kunci), k);

test('tombol tema: berganti, tersimpan, dan bertahan setelah muat ulang', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  expect(await gelap(page)).toBe(false);

  await page.getByRole('button', { name: 'Ubah ke mode gelap' }).click();
  expect(await gelap(page)).toBe(true);
  expect(await simpanan(page, 'phm-tema')).toBe('gelap');
  // Labelnya ikut berubah, jadi tombolnya bisa dipakai bolak-balik.
  await expect(page.getByRole('button', { name: 'Ubah ke mode terang' })).toBeVisible();

  await page.reload();
  expect(await gelap(page)).toBe(true);

  await page.getByRole('button', { name: 'Ubah ke mode terang' }).click();
  expect(await gelap(page)).toBe(false);
  expect(await simpanan(page, 'phm-tema')).toBe('terang');
});

test('sidebar ciut: logo jadi tombol pembukanya dan keadaannya bertahan antar halaman', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  // Sidebar menu, bukan drawer profil yang juga sebuah <aside>.
  const menu = page.locator('aside:not([role="dialog"])').first();
  // Lebarnya beranimasi 300ms, jadi ditunggu sampai tenang, bukan dengan jeda tetap.
  const lebar = async () => {
    let a = -1;
    for (let i = 0; i < 20; i += 1) {
      const b = await menu.evaluate((el) => el.getBoundingClientRect().width);
      if (b === a) return b;
      a = b;
      await page.waitForTimeout(120);
    }
    return a;
  };
  const penuh = await lebar();

  await page.getByRole('button', { name: 'Sembunyikan menu samping' }).click();
  const ciut = await lebar();
  expect(ciut).toBeLessThan(penuh);
  expect(await simpanan(page, 'phm-sidebar')).toBe('ciut');

  // Pindah halaman: tetap ciut, tidak kembali melebar sendiri.
  //
  // Lebarnya dibaca setelah tombol pembuka muncul. Pilihan ciut disimpan di
  // `localStorage` dan dibaca sesudah hidrasi, jadi pada muat halaman penuh
  // sidebar sempat terlihat lebar sekejap sebelum menciut — kalau diukur lebih
  // awal, yang terbaca lebar SSR-nya, bukan pilihan penggunanya.
  await page.goto('/reports');
  const buka = page.getByRole('button', { name: 'Tampilkan menu samping' });
  await expect(buka).toBeVisible();
  expect(await lebar()).toBeCloseTo(ciut, 0);

  // Saat ciut, satu-satunya jalan membuka kembali adalah logonya.
  await buka.click();
  expect(await lebar()).toBeCloseTo(penuh, 0);
  expect(await simpanan(page, 'phm-sidebar')).toBe('buka');
});

test('drawer profil: buka, ukuran teks, dan tiga cara menutup', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  const drawer = page.getByRole('dialog', { name: 'Profil dan pengaturan' });
  const pemicu = page.getByRole('button', { name: /^Profil / });

  await pemicu.click();
  await expect(drawer).toBeVisible();
  // Identitas yang ditampilkan memang milik pengguna yang masuk.
  await expect(drawer.getByText('PHM-PMP-001')).toBeVisible();

  // Ukuran teks tersimpan dan terbaca di atribut dokumen.
  await drawer.getByRole('button', { name: 'Besar' }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.teks)).toBe('besar');
  expect(await simpanan(page, 'phm-teks')).toBe('besar');
  await drawer.getByRole('button', { name: 'Normal' }).click();
  expect(await page.evaluate(() => document.documentElement.dataset.teks)).toBe('normal');

  // Tombol ×.
  await drawer.getByRole('button', { name: 'Tutup profil' }).click();
  await expect(drawer).toBeHidden();

  // Esc.
  await pemicu.click();
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();

  // Klik overlay di luar panelnya.
  await pemicu.click();
  await expect(drawer).toBeVisible();
  await page.mouse.click(60, 400);
  await expect(drawer).toBeHidden();

  // Halaman di belakangnya tetap bisa dipakai sesudah drawer ditutup.
  await expect(page.locator('h1')).toBeVisible();
  await page.getByRole('link', { name: 'Problem Report', exact: true }).first().click();
  await expect(page).toHaveURL(/\/reports/);
});

test('ganti kata sandi terjangkau dari drawer profil', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /^Profil / }).click();
  const drawer = page.getByRole('dialog', { name: 'Profil dan pengaturan' });
  await drawer.getByRole('link', { name: /sandi/i }).click();
  await expect(page).toHaveURL(/\/ganti-sandi/);
  await expect(page.locator('#lama')).toBeVisible();
});
