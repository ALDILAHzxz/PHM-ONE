import { expect, test } from '@playwright/test';
import { AKUN, masuk, tanpaGulirHorizontal } from './bantu';

test('MPR-01/03: bagian lengkap, tertutup sendiri = 0', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/mpr');
  for (const t of ['The Best Performance', 'Transparansi penutupan', 'Problem per Department', 'Problem per penyebab / kategori', 'Peringkat department pelapor', 'Paling responsif', 'Paling banyak menyelesaikan', 'Improvement bulan ini'])
    await expect(page.getByRole('heading', { name: t })).toBeVisible();
  await expect(page.getByText('Hanya menghitung laporan yang divalidasi Kadept.')).toBeVisible();
  for (const t of await page.locator('[data-transparansi]').allInnerTexts()) expect(t).toBe('0');
  await expect(page.getByText('Tidak dimungkinkan: setiap penyelesaian wajib divalidasi Kadept.')).toBeVisible();
});

test('MPR-02: bulan & departemen bertahan; panel, bukan pindah halaman', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/mpr?dept=qc-proses');
  await page.getByRole('button', { name: 'Bulan sebelumnya' }).click();
  await expect(page).toHaveURL(/bulan=\d{4}-\d{2}/);
  const url = new URL(page.url());
  await page.locator('[data-kpi="Dibuat bulan ini"]').click();
  await expect(page.getByTestId('panel-laporan')).toBeVisible();
  expect(new URL(page.url()).pathname).toBe('/mpr');
  await page.getByTestId('panel-laporan').locator('a[data-detail]').first().click();
  await expect(page).toHaveURL(/\/reports\//);
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page.getByTestId('panel-laporan')).toBeVisible();
  const kembali = new URL(page.url());
  expect(kembali.searchParams.get('bulan')).toBe(url.searchParams.get('bulan'));
  expect(kembali.searchParams.get('dept')).toBe('qc-proses');
});

test('MPR departemen terkunci untuk Kadept', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  await page.goto('/mpr?dept=qc-proses');
  await expect(page.getByText('Monthly Problem Report Departemen Produksi.')).toBeVisible();
  await expect(page.getByText('Department: Produksi')).toBeVisible();
});

test('MYP-01/02: tab, sumber, filter & halaman di URL', async ({ page }) => {
  await masuk(page, AKUN.LEADER_QC);
  await page.goto('/my-problem');
  const tab = page.getByRole('navigation', { name: 'Tab My Problem' });
  for (const t of [/Dibuat Saya \(\d+\)/, /Ditugaskan ke Saya \(\d+\)/, /Dilaporkan atas nama Saya \(\d+\)/]) await expect(tab.getByRole('link', { name: t })).toBeVisible();
  await expect(page.locator('tr[data-baris]')).toHaveCount(20);
  await page.getByRole('button', { name: 'Berikutnya' }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.locator('a[data-detail]').filter({ visible: true }).first().click();
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page).toHaveURL(/\/my-problem\?page=2/);
  await tab.getByRole('link', { name: /Ditugaskan/ }).click();
  await expect(page).toHaveURL(/tab=ditugaskan/);
  await expect(page).not.toHaveURL(/page=2/);
  await page.getByRole('navigation', { name: 'Sumber laporan' }).getByRole('link', { name: /Laporan Jarwo/ }).click();
  await expect(page).toHaveURL(/sumber=JARWO/);
});

for (const [role, nik, judul] of [
  ['KARYAWAN', 'PHM-KRY-002', ['Buat laporan', 'Bagian wajib', 'My Problem']],
  ['LEADER', 'PHM-LDR-006', ['New Problem dan lapor atas nama tim', 'Mulai tangani dan Ajukan Selesai', 'Foto After wajib']],
  ['KADEPT', 'PHM-KDP-005', ['Menunggu validasi', 'Validasi atau Tolak', 'Laporan sendiri']],
  ['PIMPINAN', AKUN.PIMPINAN, ['Semua departemen', 'MPR dan The Best Performance', 'Validasi Eskalasi']],
  ['ADMIN', AKUN.ADMIN, ['Master data', 'Pengguna, role, departemen', 'Audit log']],
] as const)
  for (const [vp, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const)
    test(`HELP-01: tur ${role} ${vp}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      // Turnya selalu dimulai dari Bantuan, bukan dari tur login pertama.
      // Tanda "tur sudah selesai" tersimpan di server dan dipakai bersama
      // seluruh suite, jadi apakah ia muncul otomatis bergantung pada urutan
      // tes — dan `isVisible()` yang dibaca sekali bisa mendahuluinya: begitu
      // lapisan turnya menyusul terpasang di halaman Bantuan, ia menutupi
      // tombol "Ulangi tur" yang sedang diklik dan tes habis di timeout.
      // `masuk` bawaan mematikan tur otomatis; munculnya sendiri diuji
      // terpisah di tes sesudah blok ini.
      await masuk(page, nik);
      await page.goto('/bantuan');
      await page.getByRole('button', { name: 'Ulangi tur' }).click();
      const tur = page.getByTestId('tur');
      await expect(tur).toBeVisible();
      const semua = ['Selamat datang di PHM-ONE', 'Menu utama', 'Cari dan filter', 'Notifikasi', 'Tanya Bheesa', ...judul];
      for (const [i, j] of semua.entries()) {
        await expect(tur.getByRole('heading')).toHaveText(j);
        await expect(tur.getByText(`${i + 1} / ${semua.length}`)).toBeVisible();
        // Kartu penjelasan selalu utuh di dalam layar.
        await page.waitForTimeout(350);
        const b = (await tur.getByRole('dialog').boundingBox())!;
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.y).toBeGreaterThanOrEqual(0);
        expect(b.x + b.width).toBeLessThanOrEqual(viewport.width);
        expect(b.y + b.height).toBeLessThanOrEqual(viewport.height);
        if (i < semua.length - 1) await tur.getByRole('button', { name: 'Lanjut' }).click();
      }
      await tur.getByRole('button', { name: 'Selesai, mulai pakai' }).click();
      await expect(tur).toHaveCount(0);
      await expect(page.getByText('Siap! Anda bisa mengulang tur di Menu › Bantuan.')).toBeVisible();
      await page.goto('/dashboard');
      await expect(page.getByTestId('tur')).toHaveCount(0);
      await tanpaGulirHorizontal(page);
    });

/**
 * Tur login pertama: yang diuji di sini justru hal yang sengaja tidak
 * diandalkan blok di atas — bahwa tur muncul sendiri tanpa diminta, dan tidak
 * muncul lagi sesudah dilewati.
 *
 * `PHM-KRY-005` tidak dipakai tes lain, jadi tanda "tur selesai" miliknya
 * masih kosong sampai tes ini menyetelnya sendiri.
 */
test('HELP-01: tur muncul sendiri saat login pertama, lalu tidak lagi sesudah dilewati', async ({ page }) => {
  await masuk(page, 'PHM-KRY-005', { biarkanTur: true });
  const tur = page.getByTestId('tur');
  await expect(tur).toBeVisible();
  await expect(tur.getByRole('heading')).toHaveText('Selamat datang di PHM-ONE');

  await tur.getByRole('button', { name: 'Lewati' }).click();
  await expect(tur).toHaveCount(0);

  // Tidak kembali sesudah muat ulang maupun pindah halaman.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(tur).toHaveCount(0);
  await page.goto('/reports');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(tur).toHaveCount(0);
});

/**
 * Keluhan tim: turnya "kadang ga muncul pas login awal, tiba-tiba muncul pas
 * login berikutnya". Penyebabnya tanda "sudah ditawari" baru ditulis kalau
 * pengguna menekan Lewati/Selesai — yang mengabaikannya tersapa lagi setiap
 * login. Sekarang tandanya ditulis saat tur terbuka, jadi ia menyapa tepat
 * sekali dan sesudah itu hanya bisa dipanggil sendiri dari Bantuan.
 *
 * `PHM-KRY-013` tidak dipakai tes lain, jadi ia benar-benar "pengguna baru".
 */
test('HELP-01: tur yang diabaikan tidak menyapa lagi, tetapi tetap bisa dipanggil manual', async ({ page }) => {
  const tur = page.getByTestId('tur');

  // Login pertama: tur menyapa sendiri.
  await masuk(page, 'PHM-KRY-013', { biarkanTur: true });
  await expect(tur).toBeVisible();

  // Diabaikan — tidak ditekan Lewati maupun Selesai, hanya dimuat ulang.
  // Diulang sampai tanda dari server menyusul, bukan sekali baca.
  await expect
    .poll(async () => {
      await page.reload();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      return tur.count();
    })
    .toBe(0);

  // Login berikutnya dari sesi baru: tetap tidak menyapa.
  await masuk(page, 'PHM-KRY-013', { biarkanTur: true });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(tur).toHaveCount(0);

  // Tetapi masih bisa diminta sendiri lewat Bantuan.
  await page.goto('/bantuan');
  await page.getByRole('button', { name: 'Ulangi tur' }).click();
  await expect(tur).toBeVisible();
  await expect(tur.getByRole('heading')).toHaveText('Selamat datang di PHM-ONE');
});
