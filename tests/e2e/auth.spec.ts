import { expect, test } from '@playwright/test';
import { AKUN, aksi, masuk } from './bantu';

test('tanpa sesi → /masuk?next=', async ({ page }) => {
  await page.goto('/reports?dept=qc-proses&page=3');
  await expect(page).toHaveURL(/\/masuk\?next=%2Freports%3Fdept%3Dqc-proses%26page%3D3/);
  const r = await page.request.post('/api/aksi/notifikasi.baca', { data: {} });
  expect(r.status()).toBe(401);
});

test('NIK atau kata sandi salah → pesan umum; 5 kali gagal → terkunci', async ({ page }) => {
  const coba = (nik: string, sandi: string) => page.request.post('/api/auth/masuk', { data: { nik, sandi } });
  // Akun di luar akun demo agar tidak mengganggu uji lain; plus NIK yang tidak ada.
  for (const nik of ['PHM-KRY-015', 'PHM-XXX-999']) {
    for (let i = 0; i < 4; i++) {
      const r = await coba(nik, 'salah');
      expect(r.status()).toBe(401);
      expect((await r.json()).error).toBe('NIK atau kata sandi salah.');
    }
    const kunci = await coba(nik, 'salah');
    expect((await kunci.json()).error).toMatch(/dikunci sementara, coba lagi dalam 15 menit/);
    const benar = await coba(nik, 'demo1234');
    expect(benar.status()).toBe(401);
  }
});

test('cookie sesi httpOnly, sameSite=lax, secure', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const c = (await page.context().cookies()).find((x) => x.name === 'phm_sesi')!;
  expect(c.httpOnly).toBe(true);
  expect(c.sameSite).toBe('Lax');
  expect(c.secure).toBe(true);
  const jam = (c.expires - Date.now() / 1000) / 3600;
  expect(jam).toBeGreaterThan(7.9);
  expect(jam).toBeLessThan(8.1);
});

test('tidak ada Daftar/Google; lupa sandi mengarahkan ke Admin', async ({ page }) => {
  await page.goto('/masuk');
  await expect(page.getByText(/daftar sekarang|google|buat akun/i)).toHaveCount(0);
  await page.getByRole('button', { name: 'Lupa kata sandi?' }).click();
  await expect(page.getByText('Hubungi Admin sistem departemen Anda')).toBeVisible();
});

for (const [role, nik, menu, dept] of [
  ['KARYAWAN', AKUN.KARYAWAN, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'New Problem', 'My Problem', 'Bantuan & Tur'], 'Produksi'],
  ['LEADER', AKUN.LEADER, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'New Problem', 'My Problem', 'Analysis', 'Bantuan & Tur'], 'Produksi'],
  ['KADEPT', AKUN.KADEPT, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'New Problem', 'My Problem', 'Validasi', 'Analysis', 'Bantuan & Tur'], 'Produksi'],
  ['PIMPINAN', AKUN.PIMPINAN, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'Validasi Eskalasi', 'Analysis', 'Purchase Order', 'Bantuan & Tur'], 'Management'],
  ['ADMIN', AKUN.ADMIN, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'New Problem', 'Analysis', 'Purchase Order', 'Admin', 'Bantuan & Tur'], 'General Affair'],
  ['LEADER + can_manage_po', AKUN.LEADER_PUR, ['Dashboard', 'MPR', 'Problem Report', 'Laporan Jarwo', 'Bheesa', 'New Problem', 'My Problem', 'Analysis', 'Purchase Order', 'Bantuan & Tur'], 'Purchasing'],
] as const) {
  test(`menu ${role} sesuai PRD §6.2`, async ({ page }) => {
    await masuk(page, nik);
    const nav = page.getByRole('navigation', { name: 'Menu utama' });
    // Item Bheesa berupa <button> (membuka layar penuh, bukan pindah rute),
    // sisanya <a>; keduanya dihitung agar urutan menu tetap teruji utuh.
    const teks = (await nav.locator('> ul > li > :is(a, button)').allInnerTexts()).map((t) => t.replace(/\s*\d+\+?\s*$/, '').trim());
    expect(teks).toEqual([...menu]);
    // Identitas pengguna ada di drawer profil (ikon avatar di header kanan).
    await page.getByRole('button', { name: /^Profil / }).first().click();
    await expect(page.getByTestId('kartu-user').first()).toContainText(dept);
  });
}

// (e) KARYAWAN ditolak membuka /admin/master dan /validasi langsung dari URL.
test('(e) KARYAWAN ditolak di /admin/master dan /validasi', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  for (const url of ['/admin/master', '/admin/pengguna', '/admin/audit', '/admin/pengaturan', '/validasi', '/analysis', '/purchasing/po']) {
    await page.goto(url);
    await expect(page).toHaveURL(/\/tidak-berwenang/);
    await expect(page.getByRole('heading', { name: 'Akses ditolak' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Kembali ke Dashboard' })).toBeVisible();
  }
});

test('modul lama 404 saat feature flag mati', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  for (const url of ['/pesanan', '/pesanan/tambah', '/perencanaan', '/pengiriman', '/operator/tugas', '/supervisor/pemeriksaan', '/driver/pengiriman', '/sistem/status', '/sistem/audit']) {
    const r = await page.goto(url);
    expect(r?.status(), url).toBe(404);
  }
});

test('keluar lewat dialog menghapus sesi', async ({ page }) => {
  await masuk(page, AKUN.LEADER);
  // Keluar ada di drawer profil (ikon avatar di header kanan).
  await page.getByRole('button', { name: /^Profil / }).first().click();
  await page.getByRole('button', { name: 'Keluar' }).first().click();
  const d = page.getByRole('dialog', { name: 'Keluar dari PHM-ONE?' });
  await expect(d).toBeVisible();
  await d.getByRole('button', { name: 'Keluar' }).click();
  await expect(page).toHaveURL(/\/masuk/);
  expect((await page.context().cookies()).find((x) => x.name === 'phm_sesi')).toBeUndefined();
  expect((await aksi(page, 'notifikasi.baca')).status()).toBe(401);
});

test('token yang diubah ditolak', async ({ page, baseURL }) => {
  const klaim = Buffer.from(JSON.stringify({ uid: 'u-adm-001', role: 'ADMIN', canManagePo: true, mcp: false, ver: 1, ingat: true, exp: 9999999999, seen: 9999999999 })).toString('base64url');
  await page.context().addCookies([{ name: 'phm_sesi', value: `${klaim}.AAAA`, url: baseURL! }]);
  await page.goto('/admin/master');
  await expect(page).toHaveURL(/\/masuk/);
});

test('AUTH-01 AC-6: peringatan 2 menit sebelum 30 menit diam, lalu keluar otomatis', async ({ page }) => {
  await page.clock.install();
  await masuk(page, AKUN.LEADER_QC);
  await page.clock.fastForward('27:50');
  await expect(page.getByRole('dialog', { name: 'Masih di sini?' })).toHaveCount(0);
  await page.clock.fastForward('00:20');
  const d = page.getByRole('dialog', { name: 'Masih di sini?' });
  await expect(d).toBeVisible();
  await d.getByRole('button', { name: 'Tetap masuk' }).click();
  await expect(d).toHaveCount(0);
  await page.clock.fastForward('28:10');
  await expect(d).toBeVisible();
  await page.clock.fastForward('02:00');
  await expect(page).toHaveURL(/\/masuk\?alasan=diam/);
  await expect(page.getByText('keluar otomatis karena tidak beraktivitas')).toBeVisible();
  expect((await page.context().cookies()).find((x) => x.name === 'phm_sesi')).toBeUndefined();
});

test('"Ingat saya" → sesi 7 hari', async ({ page }) => {
  await page.goto('/masuk');
  await page.getByLabel('NIK', { exact: true }).fill(AKUN.LEADER_QC);
  await page.getByLabel('Kata sandi', { exact: true }).fill('demo1234');
  await page.getByLabel('Ingat saya di perangkat ini').check();
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/dashboard/);
  const c = (await page.context().cookies()).find((x) => x.name === 'phm_sesi')!;
  expect((c.expires - Date.now() / 1000) / 86400).toBeGreaterThan(6.9);
});
