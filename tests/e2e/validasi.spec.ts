import { expect, test, type Page } from '@playwright/test';
import { ajukanSelesai, buatLaporan, mulaiTangani } from './alur';
import { AKUN, aksi, masuk } from './bantu';

const kartu = (page: Page, nomor: string) => page.locator(`[data-validasi="${nomor}"]`);

async function siapkan(page: Page, deskripsi: string) {
  await masuk(page, AKUN.KARYAWAN);
  const r = await buatLaporan(page, { deskripsi, picDept: 'Engineering', pic: 'Bima Anggara' });
  await masuk(page, 'PHM-KRY-006');
  await mulaiTangani(page, r.id);
  await ajukanSelesai(page, r.id);
  return r;
}

async function notif(page: Page, nomor: string): Promise<string[]> {
  const r = await page.request.get('/api/notifikasi');
  const { items } = (await r.json()) as { items: { title: string; reason: string }[] };
  return items.filter((n) => n.title.includes(nomor)).map((n) => `${n.title} | ${n.reason}`);
}

test('(a) buat → tangani → ajukan → validasi Kadept', async ({ page }) => {
  const { id, nomor } = await siapkan(page, 'Uji alur lengkap sampai divalidasi');

  // Leader dan Karyawan tidak bisa memvalidasi walau memanggil aksi langsung (AUTH-04 AC-5).
  expect((await aksi(page, 'report.validate', { id })).status()).toBe(403);
  await masuk(page, 'PHM-LDR-005');
  expect((await aksi(page, 'report.validate', { id })).status()).toBe(403);
  // Kadept departemen lain dan Pimpinan (belum eskalasi) juga tidak.
  for (const nik of [AKUN.KADEPT_QC, AKUN.PIMPINAN, AKUN.ADMIN]) {
    await masuk(page, nik);
    expect((await aksi(page, 'report.validate', { id })).status(), nik).toBe(403);
  }

  await masuk(page, AKUN.KADEPT_ENG);
  expect(await notif(page, nomor)).toEqual(expect.arrayContaining([expect.stringContaining('menunggu validasi')]));
  await page.goto(`/validasi?q=${nomor}`);
  const k = kartu(page, nomor);
  await expect(k).toContainText('Bima Anggara');
  await expect(k).toContainText('Baut pengikat kendor');
  await expect(k.getByRole('img', { name: /Foto after/ })).toBeVisible();
  await k.getByRole('button', { name: 'Validasi Selesai' }).click();
  const d = page.getByRole('dialog', { name: `Validasi ${nomor} sebagai selesai?` });
  await d.getByLabel('Komentar').fill('Sudah dicek di lapangan');
  await d.getByRole('button', { name: 'Validasi Selesai' }).click();
  await expect(page.getByText('Divalidasi', { exact: true })).toBeVisible();
  await expect(k).toHaveCount(0);

  await page.goto(`/reports/${id}`);
  await expect(page.getByText('COMPLETED', { exact: true }).first()).toBeVisible();
  const v = page.locator('[data-riwayat="VALIDATED"]');
  await expect(v).toContainText('Fajar Nugroho');
  await expect(v).toContainText('Sudah dicek di lapangan');
  // Final: tidak bisa divalidasi atau ditolak lagi.
  expect((await aksi(page, 'report.validate', { id })).status()).toBe(409);
  expect((await aksi(page, 'report.reject', { id, komentar: 'alasan yang cukup panjang' })).status()).toBe(409);

  await masuk(page, AKUN.KARYAWAN);
  expect(await notif(page, nomor)).toEqual(expect.arrayContaining([`${nomor} divalidasi | Laporan Anda divalidasi`]));
});

test('(b) tolak dengan alasan → kembali ON PROGRESS dengan tanda Ditolak', async ({ page }) => {
  const { id, nomor } = await siapkan(page, 'Uji penolakan penyelesaian oleh Kadept');
  await masuk(page, AKUN.KADEPT_ENG);
  expect((await aksi(page, 'report.reject', { id, komentar: 'pendek' })).status()).toBe(422);
  await page.goto(`/validasi?q=${nomor}`);
  await kartu(page, nomor).getByRole('button', { name: 'Tolak' }).click();
  const d = page.getByRole('dialog', { name: `Tolak penyelesaian ${nomor}?` });
  const tombol = d.getByRole('button', { name: 'Tolak' });
  await d.getByLabel(/Alasan penolakan/).fill('Kurang');
  await expect(tombol).toBeDisabled();
  await d.getByLabel(/Alasan penolakan/).fill('Foto After belum menunjukkan baut yang diganti.');
  await tombol.click();
  await expect(page.getByText('Ditolak, dikembalikan ke PIC')).toBeVisible();

  await masuk(page, 'PHM-KRY-006');
  expect(await notif(page, nomor)).toEqual(expect.arrayContaining([expect.stringContaining(`${nomor} ditolak`)]));
  await page.goto(`/reports/${id}`);
  await expect(page.getByText('DITOLAK KADEPT').first()).toBeVisible();
  await expect(page.getByText('ON PROGRESS', { exact: true }).first()).toBeVisible();
  await expect(page.getByText('Foto After belum menunjukkan baut yang diganti.').first()).toBeVisible();
  await page.goto(`/reports?q=${nomor}`);
  await expect(page.locator(`tr[data-baris="${nomor}"]`)).toContainText('DITOLAK KADEPT');
  // Ajukan ulang menghapus tanda.
  await page.goto(`/reports/${id}`);
  await page.getByRole('button', { name: 'Ajukan Selesai' }).filter({ visible: true }).click();
  await page.getByRole('dialog', { name: /Ajukan/ }).getByRole('button', { name: 'Ajukan Selesai' }).click();
  await expect(page.getByText('Diajukan, menunggu validasi')).toBeVisible();
  await expect(page.getByText('DITOLAK KADEPT')).toHaveCount(0);
  await expect(page.locator('[data-riwayat="REJECTED"]')).toContainText('Fajar Nugroho');
});

test('(c) Kadept tidak bisa memvalidasi laporan sendiri → eskalasi Pimpinan', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  const { id, nomor } = await buatLaporan(page, { deskripsi: 'Uji larangan validasi diri Kadept Produksi', picDept: 'Produksi' });
  await masuk(page, AKUN.LEADER);
  await mulaiTangani(page, id);
  await ajukanSelesai(page, id);

  await masuk(page, AKUN.KADEPT);
  await page.goto(`/validasi?q=${nomor}`);
  // FIX-08: tidak ada di antrean yang bisa divalidasi, tetapi tampil di bagian eskalasi dengan alasan.
  await expect(page.getByRole('list', { name: 'Antrean validasi' }).locator(`[data-validasi="${nomor}"]`)).toHaveCount(0);
  await expect(page.getByRole('list', { name: 'Dieskalasi ke Pimpinan' }).locator(`[data-validasi="${nomor}"]`)).toContainText('Sudah dieskalasi ke Pimpinan.');
  await page.goto(`/reports/${id}`);
  await expect(page.getByText('Anda tidak bisa memvalidasi laporan yang Anda buat atau tangani sendiri.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Validasi Selesai' })).toHaveCount(0);
  const r = await aksi(page, 'report.validate', { id });
  expect(r.status()).toBe(403);
  expect((await r.json()).error).toContain('buat atau tangani sendiri');
  expect((await aksi(page, 'report.reject', { id, komentar: 'alasan yang cukup panjang' })).status()).toBe(403);

  await masuk(page, AKUN.PIMPINAN);
  expect(await notif(page, nomor)).toHaveLength(1);
  await page.goto(`/validasi?q=${nomor}`);
  await expect(kartu(page, nomor)).toContainText('Kadept adalah pelapor');
  await kartu(page, nomor).getByRole('button', { name: 'Validasi Selesai' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Validasi Selesai' }).click();
  await expect(page.getByText('Divalidasi', { exact: true })).toBeVisible();
  await page.goto(`/reports/${id}`);
  await expect(page.locator('[data-riwayat="VALIDATED"]')).toContainText('Ir. Bambang Santoso');
});

// (f)
test('(f) notifikasi laporan baru tidak sampai ke departemen tak terkait', async ({ page }) => {
  await masuk(page, AKUN.LEADER);
  const { nomor } = await buatLaporan(page, { deskripsi: 'Uji penerima notifikasi untuk Maintenance', picDept: 'Maintenance', pic: 'Gilang Prakoso' });
  for (const [nik, ada] of [
    [AKUN.LEADER_MTC, true], ['PHM-KDP-004', true], ['PHM-KRY-008', true], ['PHM-KRY-009', true], // Maintenance
    [AKUN.KADEPT, true], // Kadept pelapor
    [AKUN.LEADER_QC, false], [AKUN.KADEPT_QC, false], ['PHM-KRY-004', false], // QC Proses
    [AKUN.LEADER_PUR, false], [AKUN.KADEPT_ENG, false], [AKUN.PIMPINAN, false], [AKUN.ADMIN, false], [AKUN.KARYAWAN, false], [AKUN.LEADER, false],
  ] as const) {
    await masuk(page, nik);
    expect((await notif(page, nomor)).length, nik).toBe(ada ? 1 : 0);
  }
  await masuk(page, 'PHM-KRY-008');
  expect(await notif(page, nomor)).toEqual([`Anda ditunjuk sebagai PIC ${nomor} | Anda ditunjuk sebagai PIC`]);
});

test('NOTIF-02: lonceng, kelompok, alasan, tandai dibaca', async ({ page }) => {
  await masuk(page, AKUN.KADEPT_QC);

  // Lonceng di header adalah tautan ke /notifikasi, bukan pembuka panel samping
  // (keputusan REV-A6; lihat komentar di `HeaderAtas`). Jumlah yang belum
  // dibaca ikut di nama aksesibelnya.
  await page.getByRole('link', { name: /^Notifikasi, \d+ belum dibaca$/ }).click();
  await expect(page.getByRole('heading', { name: 'Notifikasi', level: 1 })).toBeVisible();

  const daftar = page.locator('[data-daftar]');
  // Dikelompokkan per waktu: tiap kelompok satu <section aria-label>.
  await expect(daftar.getByRole('region').first()).toBeVisible();
  // Setiap item menuliskan alasan ia sampai ke orang ini.
  await expect(daftar.locator('[data-alasan]').first()).not.toBeEmpty();

  await daftar.getByRole('button', { name: 'Tandai semua dibaca' }).click();
  // Tombolnya tetap ada sebagai keterangan, tapi mati dan berganti kalimat.
  await expect(daftar.getByRole('button', { name: 'Tidak ada notifikasi baru' })).toBeDisabled();
  // Badge di lonceng ikut hilang, jadi namanya tinggal "Notifikasi".
  await expect(page.getByRole('link', { name: 'Notifikasi', exact: true })).toBeVisible();

  await daftar.locator('a[href^="/reports/"]').first().click();
  await expect(page).toHaveURL(/\/reports\//);
});

test('VAL-06: badge validasi berkurang tanpa muat ulang', async ({ page }) => {
  await masuk(page, AKUN.KADEPT_QC);
  await page.goto('/validasi');
  const menu = page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: /^Validasi/ });
  const sebelum = Number((await menu.innerText()).match(/\d+/)![0]);
  await page.evaluate(() => ((window as unknown as { penanda: number }).penanda = 1));
  await page.getByRole('button', { name: 'Validasi Selesai' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Validasi Selesai' }).click();
  await expect(page.getByText('Divalidasi', { exact: true })).toBeVisible();
  await expect.poll(async () => Number((await menu.innerText()).match(/\d+/)?.[0] ?? 0)).toBe(sebelum - 1);
  expect(await page.evaluate(() => (window as unknown as { penanda?: number }).penanda)).toBe(1);
});
