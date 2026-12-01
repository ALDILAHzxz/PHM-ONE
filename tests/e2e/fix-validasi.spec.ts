import { expect, test } from '@playwright/test';
import { AKUN, aksi, masuk } from './bantu';

test('FIX-08 & FIX-11: antrean Fajar bisa divalidasi atau beralasan; Pimpinan punya eskalasi', async ({ page }) => {
  await masuk(page, AKUN.KADEPT_ENG);
  await page.goto('/validasi');
  const antrean = page.getByRole('list', { name: 'Antrean validasi' });
  await expect(antrean.locator('article')).not.toHaveCount(0);
  // Setiap kartu di antrean punya tombol Validasi & Tolak.
  const kartu = antrean.locator('article');
  for (let i = 0; i < (await kartu.count()); i++) {
    await expect(kartu.nth(i).getByRole('button', { name: 'Validasi Selesai' })).toBeVisible();
    await expect(kartu.nth(i).getByRole('button', { name: 'Tolak' })).toBeVisible();
  }
  const uji = antrean.locator('article', { hasText: 'Jig welding bergeser 2 mm' });
  await expect(uji).toContainText('Citra Handayani');

  const esk = page.getByRole('list', { name: 'Dieskalasi ke Pimpinan' });
  await expect(page.getByRole('heading', { name: /^Dieskalasi ke Pimpinan \(\d+\)$/ })).toBeVisible();
  const milik = esk.locator('article', { hasText: 'Surface grinding bergetar' });
  await expect(milik).toContainText('Tidak bisa Anda validasi karena Anda pembuat laporan ini. Sudah dieskalasi ke Pimpinan.');
  await expect(milik.getByRole('button', { name: 'Validasi Selesai' })).toHaveCount(0);
  await expect(page.getByText('WAITING VALIDATION')).toHaveCount(0);

  // Validasi satu laporan uji (DPR-07).
  await uji.getByRole('button', { name: 'Validasi Selesai' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Validasi Selesai' }).click();
  await expect(page.getByText('Divalidasi', { exact: true })).toBeVisible();
  await expect(antrean.locator('article', { hasText: 'Jig welding bergeser 2 mm' })).toHaveCount(0);

  // 1.B-6: Pimpinan memvalidasi eskalasi.
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/validasi');
  const p = page.getByRole('list', { name: 'Antrean validasi' });
  await expect(p.locator('article', { hasText: 'Surface grinding bergetar' })).toContainText('Kadept adalah pelapor');
  const lama = p.locator('article', { hasText: 'Wire cut berhenti' });
  await expect(lama).toContainText('Menunggu > 3 hari kerja');
  await lama.getByRole('button', { name: 'Tolak' }).click();
  await page.getByRole('dialog').getByLabel(/Alasan penolakan/).fill('Belum ada bukti uji potong ulang.');
  await page.getByRole('dialog').getByRole('button', { name: 'Tolak' }).click();
  await expect(page.getByText('Ditolak, dikembalikan ke PIC')).toBeVisible();
});

test('FIX-11: data uji Citra untuk Ajukan Selesai dan tanda Ditolak', async ({ page }) => {
  await masuk(page, 'PHM-LDR-005');
  await page.goto('/my-problem?tab=ditugaskan&q=Punch dies tumpul');
  await expect(page.locator('tr[data-baris]').first()).toContainText('ON PROGRESS');
  await page.goto('/my-problem?tab=ditugaskan&q=Baut pengikat jig kendor');
  await expect(page.locator('tr[data-baris]').first()).toContainText('DITOLAK KADEPT');
  await page.locator('a[data-detail]').filter({ visible: true }).first().click();
  await expect(page.getByText('Foto After belum memperlihatkan bagian yang diperbaiki.').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ajukan Selesai' }).filter({ visible: true })).toBeVisible();
});

test('FIX-11: Reset data demo hanya Admin, dengan konfirmasi, tercatat', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  expect((await aksi(page, 'admin.data.reset', { konfirmasi: 'RESET' })).status()).toBe(403);

  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/master?tab=category');
  await page.getByLabel('Kategori baru').fill('Kategori Sebelum Reset');
  await page.getByRole('button', { name: 'Tambah' }).click();
  await expect(page.locator('[data-master="Kategori Sebelum Reset"]')).toBeVisible();

  await page.goto('/admin/pengaturan');
  await page.getByRole('button', { name: 'Reset data demo' }).click();
  const d = page.getByRole('dialog', { name: 'Reset semua data demo?' });
  await expect(d.getByRole('button', { name: 'Reset data demo' })).toBeDisabled();
  await d.getByLabel('Ketik RESET untuk melanjutkan').fill('RESET');
  await d.getByRole('button', { name: 'Reset data demo' }).click();
  await expect(page.getByText('Data demo dikembalikan ke kondisi awal')).toBeVisible();
  await page.waitForLoadState('load');
  await page.goto('/admin/master?tab=category');
  await expect(page.locator('[data-master="Kategori Sebelum Reset"]')).toHaveCount(0);
  await page.goto('/admin/audit?aksi=RESET_DATA_DEMO');
  await expect(page.locator('[data-audit="RESET_DATA_DEMO"]')).toHaveCount(1);
});
