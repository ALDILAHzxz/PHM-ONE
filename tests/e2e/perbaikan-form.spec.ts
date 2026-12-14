import { expect, test } from '@playwright/test';
import { pilihCombo } from './alur';
import { AKUN, masuk } from './bantu';

/**
 * Perbaikan lanjutan setelah revisi tahap 2:
 * 1. Panah <select> sama dengan panah Combobox (bukan panah bawaan browser).
 * 2. Nomor "Periksa & Simpan" berwarna seperti nomor lain sampai seluruh
 *    bagian lengkap, lalu menjadi centang.
 * 3. Combobox: Enter tidak lagi menambah/menghapus pilihan tanpa sengaja dan
 *    bisa pindah ke kolom berikutnya; panah = tombol buka/tutup.
 */

const CHEVRON = /data:image\/svg\+xml.*m6 9 6 6 6-6/;

test('panah select di MPR dan Problem Report memakai ikon chevron yang sama', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/mpr');
  const bulan = page.getByRole('group', { name: 'Bulan' }).locator('select');
  await expect(bulan).toHaveCSS('appearance', 'none');
  await expect(bulan).toHaveCSS('background-image', CHEVRON);

  await page.goto('/reports');
  const urut = page.getByLabel('Urutkan');
  await expect(urut).toHaveCSS('appearance', 'none');
  await expect(urut).toHaveCSS('background-image', CHEVRON);
});

test('nomor 5 tidak hijau sebelum lengkap dan menjadi centang setelah semua terisi', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const no5 = page.locator('#bagian-4 span').first();
  const no1 = page.locator('#bagian-0 span').first();
  await expect(no5).toHaveText('5');
  await expect(no5).toHaveClass(/bg-accent/);
  // Warna nomor 5 sama dengan nomor yang belum lengkap.
  const warna = await no1.evaluate((el) => getComputedStyle(el).backgroundColor);
  await expect(no5).toHaveCSS('background-color', warna);

  await pilihCombo(page, 'machineId', 'Press 110T-01');
  await pilihCombo(page, 'categoryId', 'Machine');
  await page.getByLabel(/^Deskripsi/).fill('Uji nomor lima menjadi centang');
  await page.getByRole('button', { name: 'MEDIUM', exact: true }).click();
  await expect(no5.getByLabel('Lengkap')).toHaveCount(0);
  await pilihCombo(page, 'picDepartmentIds', 'Maintenance');

  await expect(page.getByText('Semua kolom wajib sudah lengkap.')).toBeVisible();
  await expect(no5.getByLabel('Lengkap')).toBeVisible();
  await expect(no5).toHaveClass(/bg-status-completed-soft/);
});

test('Enter di PIC Department: memilih yang dicari, lalu pindah ke Nama PIC tanpa menambah pilihan', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const dept = page.locator('#picDepartmentIds');
  const chip = page.locator('#f-picDepartmentIds').getByRole('list', { name: 'Terpilih' }).getByRole('listitem');

  // Enter tanpa mengetik: tidak memilih apa pun, fokus pindah ke kolom berikutnya.
  await dept.click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await dept.press('Enter');
  await expect(chip).toHaveCount(0);
  await expect(dept).not.toBeFocused();

  // Ketik lalu Enter: terpilih, daftar menutup, kata cari kosong.
  await dept.click();
  await dept.fill('Maint');
  await dept.press('Enter');
  await expect(chip).toHaveText(['Maintenance']);
  await expect(dept).toHaveAttribute('aria-expanded', 'false');
  await expect(dept).toHaveValue('');

  // Enter sekali lagi: lanjut ke Nama PIC, pilihan tidak bertambah/terhapus.
  await dept.press('Enter');
  await expect(page.locator('#picUserIds')).toBeFocused();
  await expect(chip).toHaveText(['Maintenance']);

  // Panah bawah lalu Enter tetap bisa memilih lewat keyboard.
  await page.locator('#picUserIds').press('ArrowDown');
  await page.locator('#picUserIds').press('Enter');
  await expect(page.locator('#f-picUserIds').getByRole('list', { name: 'Terpilih' }).getByRole('listitem')).toHaveCount(1);
});

test('panah Combobox menjadi tombol buka/tutup dan menghadap ke atas saat terbuka', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const f = page.locator('#f-picDepartmentIds');
  await f.getByRole('button', { name: 'Buka daftar pilihan' }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await expect(page.locator('#picDepartmentIds')).toBeFocused();
  const tutup = f.getByRole('button', { name: 'Tutup daftar pilihan' });
  await expect(tutup.locator('svg')).toHaveClass(/rotate-180/);

  // Multi: klik opsi tidak menutup daftar; tutup lewat panah.
  await page.getByRole('option', { name: 'Engineering', exact: true }).click();
  await page.getByRole('option', { name: 'Maintenance', exact: true }).click();
  await expect(page.getByRole('listbox')).toBeVisible();
  await tutup.click();
  await expect(page.getByRole('listbox')).toHaveCount(0);
  await expect(f.getByRole('button', { name: 'Buka daftar pilihan' }).locator('svg')).not.toHaveClass(/rotate-180/);
  await expect(f.getByRole('list', { name: 'Terpilih' }).getByRole('listitem')).toHaveText(['Engineering', 'Maintenance']);
});
