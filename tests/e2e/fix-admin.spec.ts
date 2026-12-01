import { expect, test } from '@playwright/test';
import { AKUN, masuk } from './bantu';

// Uji otomatis baru #5 (PRD-perbaikan §4): perubahan Admin bertahan setelah reload.

test('FIX-06: nonaktifkan section, ubah nama (Enter), tambah; bertahan setelah reload; hilang dari form; tercatat', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/master?tab=section&q=Welding');
  const baris = page.locator('[data-master="Welding"]');
  await expect(baris).toContainText('Aktif');
  await baris.getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(page.getByText('Dinonaktifkan', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-master="Welding"]')).toContainText(/Nonaktif(?!kan)/);

  // Tidak muncul di form New Problem (Leader Produksi).
  await masuk(page, AKUN.LEADER);
  await page.goto('/reports/new');
  const opsi = await page.locator('#section option').allInnerTexts();
  expect(opsi).not.toContain('Welding');
  expect(opsi).toContain('Assembly');

  // Ubah nama dengan Enter; Esc membatalkan.
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/master?tab=section&q=Assembly');
  await page.locator('[data-master="Assembly"]').getByRole('button', { name: 'Ubah' }).click();
  const isian = page.getByLabel('Nama Assembly');
  await isian.fill('Batal ini');
  await isian.press('Escape');
  await expect(page.locator('[data-master="Assembly"]')).toBeVisible();
  await page.locator('[data-master="Assembly"]').getByRole('button', { name: 'Ubah' }).click();
  await page.getByLabel('Nama Assembly').fill('Assembly Akhir');
  await page.getByLabel('Nama Assembly').press('Enter');
  await expect(page.getByText('Disimpan', { exact: true })).toBeVisible();
  await page.goto('/admin/master?tab=section&q=Assembly');
  await expect(page.locator('[data-master="Assembly Akhir"]')).toBeVisible();

  // Tambah.
  await page.getByLabel('Section baru').fill('Section Uji FIX-06');
  await page.locator('#induk-baru').selectOption({ label: 'Produksi' });
  await page.getByRole('button', { name: 'Tambah' }).click();
  await expect(page.getByText('Ditambahkan', { exact: true })).toBeVisible();
  await page.goto('/admin/master?tab=section&q=FIX-06');
  await expect(page.locator('[data-master="Section Uji FIX-06"]')).toContainText('Aktif');

  await masuk(page, AKUN.LEADER);
  await page.goto('/reports/new');
  expect(await page.locator('#section option').allInnerTexts()).toEqual(expect.arrayContaining(['Assembly Akhir', 'Section Uji FIX-06']));

  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/audit?q=Welding');
  await expect(page.locator('[data-audit="STATUS_MASTER"]').first()).toContainText('ACTIVE → INACTIVE');
  await page.goto('/admin/audit?q=Assembly');
  await expect(page.locator('[data-audit="UBAH_MASTER"]').first()).toContainText('Assembly → Assembly Akhir');

  // Kembalikan agar uji lain tidak terpengaruh.
  await page.goto('/admin/master?tab=section&q=Welding');
  await page.locator('[data-master="Welding"]').getByRole('button', { name: 'Aktifkan' }).click();
  await expect(page.getByText('Diaktifkan', { exact: true })).toBeVisible();
});

test('FIX-06: aksi master yang gagal memakai toast galat dan nilai lama tetap', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/master?tab=category&q=Dies');
  await page.route('**/api/aksi/admin.master.status', (r) => r.fulfill({ status: 0, body: '' }).catch(() => r.abort()));
  await page.locator('[data-master="Dies"]').getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Jaringan terputus|kesalahan/ })).toBeVisible();
  await expect(page.locator('[data-master="Dies"]')).toContainText(/Aktif/);
  await expect(page.locator('[data-master="Dies"]')).not.toContainText(/Nonaktif(?!kan)/);
});

test('FIX-07: tambah pengguna, NIK ganda, login, jadi anggota tim, ubah role mengubah menu', async ({ page, browser }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/pengguna');
  await page.getByRole('button', { name: 'Tambah Pengguna' }).click();
  await page.locator('#p-nik').fill('PHM-KRY-001');
  await page.locator('#p-name').fill('Uji Ganda');
  await page.locator('#p-role').selectOption('KARYAWAN');
  await page.locator('#p-dept').selectOption({ label: 'QC Proses' });
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('#p-nik-ket')).toHaveText('NIK sudah dipakai.');

  await page.locator('#p-nik').fill('PHM-KRY-099');
  await page.locator('#p-name').fill('Uji Pengguna');
  await page.getByRole('button', { name: 'Simpan' }).click();
  const sandi = await page.getByTestId('sandi-awal').innerText();
  await page.getByRole('button', { name: 'Sudah dicatat' }).click();
  await page.reload();
  await page.goto('/admin/pengguna?q=PHM-KRY-099');
  await expect(page.locator('[data-pengguna="PHM-KRY-099"]')).toContainText('Karyawan / Operator · QC Proses');

  const ctx = await browser.newContext();
  const dia = await ctx.newPage();
  await dia.goto('/masuk');
  await dia.getByLabel('NIK', { exact: true }).fill('PHM-KRY-099');
  await dia.getByLabel('Kata sandi', { exact: true }).fill(sandi);
  await dia.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(dia).toHaveURL(/dashboard/);
  await expect(dia.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'Analysis' })).toHaveCount(0);

  // Muncul di pilihan anggota tim Leader QC Proses.
  const leader = await (await browser.newContext()).newPage();
  await masuk(leader, AKUN.LEADER_QC);
  await leader.goto('/reports/new');
  await leader.getByRole('button', { name: 'Anggota tim' }).click();
  await leader.locator('#reportedForId').click();
  await expect(leader.getByRole('option', { name: 'Uji Pengguna' })).toBeVisible();

  // Ubah role → menu yang dilihat berubah setelah masuk ulang.
  await page.locator('[data-pengguna="PHM-KRY-099"]').getByRole('button', { name: 'Ubah' }).click();
  await page.locator('#p-role').selectOption('LEADER');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Disimpan', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-pengguna="PHM-KRY-099"]')).toContainText('Leader · QC Proses');
  await dia.goto('/dashboard');
  await expect(dia).toHaveURL(/alasan=sesi/);
  await dia.getByLabel('NIK', { exact: true }).fill('PHM-KRY-099');
  await dia.getByLabel('Kata sandi', { exact: true }).fill(sandi);
  await dia.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(dia.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'Analysis' })).toBeVisible();
  await ctx.close();
});
