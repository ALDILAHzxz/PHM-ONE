import { expect, test, type Page } from '@playwright/test';
import { buatLaporan, foto, mulaiTangani } from './alur';
import { AKUN, aksi, masuk, tanpaGulirHorizontal } from './bantu';

const CITRA = 'PHM-LDR-005';

async function lengkapiDanAjukan(page: Page) {
  const ajukan = page.getByRole('button', { name: 'Ajukan Selesai' }).filter({ visible: true });
  await expect(ajukan).toBeDisabled();
  await expect(page.locator('#alasan-ajukan').filter({ visible: true })).toContainText('Root cause');
  await page.locator('#rootCause').fill('Locator jig aus karena belum masuk jadwal penggantian.');
  await page.locator('#actionDescription').fill('Locator diganti dan posisi jig diukur ulang.');
  await page.locator('#completionDate').fill((await page.locator('#completionDate').getAttribute('max'))!);
  await expect(ajukan).toBeDisabled();
  await page.getByTestId('FOTO_AFTER-galeri').setInputFiles(foto('after.png'));
  await expect(page.getByText('1 Foto After tersimpan')).toBeVisible();
  await ajukan.click();
  await page.getByRole('dialog', { name: /Ajukan .* sebagai selesai/ }).getByRole('button', { name: 'Ajukan Selesai' }).click();
  await expect(page.getByText('Diajukan, menunggu validasi')).toBeVisible();
}

// Uji otomatis baru #1 (PRD-perbaikan §4).
test('siklus penuh: Karyawan → Citra tangani & ajukan → Fajar validasi → COMPLETED', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { id, nomor } = await buatLaporan(page, { deskripsi: 'Uji siklus penuh dengan PIC Citra', picDept: 'Engineering', pic: 'Citra Handayani' });

  await masuk(page, CITRA);
  await page.goto(`/my-problem?tab=ditugaskan&q=${nomor}`);
  await page.locator(`a[data-detail]`).filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(nomor);
  await page.getByRole('button', { name: 'Mulai Tangani' }).filter({ visible: true }).click();
  await expect(page.getByText('Penanganan dimulai')).toBeVisible();
  await lengkapiDanAjukan(page);
  await expect(page.getByText(/Menunggu validasi Kadept Fajar Nugroho/).filter({ visible: true })).toBeVisible();

  await masuk(page, AKUN.KADEPT_ENG);
  await page.goto(`/validasi?q=${nomor}`);
  await page.locator(`[data-validasi="${nomor}"]`).getByRole('button', { name: 'Validasi Selesai' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Validasi Selesai' }).click();
  await expect(page.getByText('Divalidasi', { exact: true })).toBeVisible();

  await page.goto(`/reports/${id}`);
  await expect(page.getByText('COMPLETED', { exact: true }).first()).toBeVisible();
  for (const [aksiRiwayat, siapa] of [
    ['CREATED', 'Rina Kusuma'], ['STATUS_CHANGED', 'Citra Handayani'], ['MEDIA_ADDED', 'Citra Handayani'],
    ['SUBMITTED_FOR_VALIDATION', 'Citra Handayani'], ['VALIDATED', 'Fajar Nugroho'],
  ] as const)
    await expect(page.locator(`[data-riwayat="${aksiRiwayat}"]`).first(), aksiRiwayat).toContainText(siapa);
});

// Uji otomatis baru #2.
test('tolak tanpa alasan ditahan → dengan alasan → ON PROGRESS + Ditolak Kadept', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { id, nomor } = await buatLaporan(page, { deskripsi: 'Uji tolak oleh Fajar', picDept: 'Engineering', pic: 'Citra Handayani' });
  await masuk(page, CITRA);
  await mulaiTangani(page, id);
  await lengkapiDanAjukan(page);

  await masuk(page, AKUN.KADEPT_ENG);
  expect((await aksi(page, 'report.reject', { id, komentar: '' })).status()).toBe(422);
  await page.goto(`/validasi?q=${nomor}`);
  await page.locator(`[data-validasi="${nomor}"]`).getByRole('button', { name: 'Tolak' }).click();
  const d = page.getByRole('dialog');
  await expect(d.getByRole('button', { name: 'Tolak' })).toBeDisabled();
  await d.getByLabel(/Alasan penolakan/).fill('Foto After belum memperlihatkan locator baru.');
  await d.getByRole('button', { name: 'Tolak' }).click();
  await expect(page.getByText('Ditolak, dikembalikan ke PIC')).toBeVisible();
  await page.goto(`/reports/${id}`);
  await expect(page.getByText('ON PROGRESS', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('DITOLAK KADEPT').first()).toBeVisible();
});

// Uji otomatis baru #3.
test('anti validasi diri: laporan Fajar tidak bisa ia validasi → antrean eskalasi Pimpinan', async ({ page }) => {
  await masuk(page, AKUN.KADEPT_ENG);
  const { id, nomor } = await buatLaporan(page, { deskripsi: 'Uji laporan milik Fajar sendiri', picDept: 'Engineering', pic: 'Citra Handayani' });
  await masuk(page, CITRA);
  await mulaiTangani(page, id);
  await lengkapiDanAjukan(page);

  await masuk(page, AKUN.KADEPT_ENG);
  await page.goto(`/validasi?q=${nomor}`);
  await expect(page.getByRole('list', { name: 'Antrean validasi' }).locator(`[data-validasi="${nomor}"]`)).toHaveCount(0);
  const esk = page.getByRole('list', { name: 'Dieskalasi ke Pimpinan' }).locator(`[data-validasi="${nomor}"]`);
  await expect(esk).toContainText('Tidak bisa Anda validasi karena Anda pembuat laporan ini.');
  expect((await aksi(page, 'report.validate', { id })).status()).toBe(403);

  await masuk(page, AKUN.PIMPINAN);
  await page.goto(`/validasi?q=${nomor}`);
  await expect(page.locator(`[data-validasi="${nomor}"]`)).toContainText('Kadept adalah pelapor');
});

for (const [vp, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const)
  test(`FIX-12: PO langkah 3 (${vp}): ringkasan galat, pratinjau, cetak`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await masuk(page, AKUN.LEADER_PUR);
    await page.goto('/purchasing/po/new');
    await page.getByRole('button', { name: 'Lewati, isi manual' }).click();
    await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
    const ringkas = page.locator('#ringkasan-galat-po');
    await expect(ringkas).toContainText('Pratinjau surat belum bisa dibuka. Lengkapi dulu: Mitra');
    await expect(ringkas).toContainText('Tenggat');
    await expect(ringkas).toBeInViewport();

    await page.locator('#po-mitra').fill('CV Baja Prima Sentosa');
    await page.getByLabel('Nama / part').fill('Coil SPCC 1.2 mm');
    await page.getByLabel('Jumlah', { exact: true }).fill('500');
    await page.getByLabel('Harga satuan (Rp)').fill('14500');
    await page.locator('#po-tenggat').fill('2026-12-20');
    await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
    const surat = page.getByTestId('surat-po');
    await expect(surat).toContainText('PT PUTRA HATIM MANDIRI');
    await expect(surat).toContainText('PO-PHM-(nomor otomatis)');
    await expect(surat).toContainText('7.250.000');
    await expect(surat).toContainText('Disetujui pemasok');
    for (const t of ['Kembali ubah data', 'Cetak/PDF', 'Simpan Draf', 'Terbitkan PO']) await expect(page.getByRole('button', { name: t })).toBeVisible();
    if (vp === 'mobile') {
      await page.getByRole('button', { name: 'Perbesar' }).click();
      const kotak = page.getByTestId('pratinjau-po');
      expect(await kotak.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
      await tanpaGulirHorizontal(page);
    }
    await page.emulateMedia({ media: 'print' });
    await expect(surat).toBeVisible();
    await expect(page.getByRole('button', { name: 'Terbitkan PO' })).toBeHidden();
    await expect(page.getByRole('list', { name: 'Langkah' })).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('button', { name: 'Terbitkan PO' }).click();
    await expect(page).toHaveURL(/\/purchasing\/po\/po-/);
  });

test('FIX-13 (TEM-03): nilai tema lama "sistem" diubah menjadi "terang" sebelum render', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('sekali')) {
      sessionStorage.setItem('sekali', '1');
      localStorage.setItem('phm-tema', 'sistem');
      localStorage.setItem('phm-teks', 'raksasa');
    }
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/masuk');
  expect(await page.evaluate(() => [localStorage.getItem('phm-tema'), localStorage.getItem('phm-teks'), document.documentElement.classList.contains('dark'), document.documentElement.dataset.teks])).toEqual([
    'terang', 'normal', false, 'normal',
  ]);
  await page.evaluate(() => localStorage.setItem('phm-tema', 'gelap'));
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(true);
});
