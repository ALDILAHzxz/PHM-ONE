import { expect, test, type Page } from '@playwright/test';
import { buatLaporan, pilihCombo } from './alur';
import { AKUN, aksi, masuk, teksTenang } from './bantu';

const CITRA = 'PHM-LDR-005';

async function ada(page: Page, url: string, nomor: string) {
  await page.goto(url);
  return page.locator(`[data-baris="${nomor}"], [data-kartu="${nomor}"]`).count();
}

async function totalDashboard(page: Page) {
  await page.goto('/dashboard');
  return Number((await teksTenang(page.locator('[data-kpi="Total"] .angka-rata'))).replace(/\D/g, ''));
}

// FIX-02 (DPR-01): pembuat dari empat role, PIC Engineering + Citra.
for (const [role, nik, myProblem] of [
  ['KARYAWAN', AKUN.KARYAWAN, true],
  ['LEADER', AKUN.LEADER, true],
  ['KADEPT', AKUN.KADEPT, true],
  ['ADMIN', AKUN.ADMIN, false],
] as const)
  test(`FIX-02: laporan dari ${role} langsung muncul di semua tampilan terkait`, async ({ page }) => {
    await masuk(page, CITRA);
    const sebelum = await totalDashboard(page);

    await masuk(page, nik);
    const { nomor } = await buatLaporan(page, { deskripsi: `Uji FIX-02 dari ${role}`, picDept: 'Engineering', pic: 'Citra Handayani' });
    await expect(page.getByText(`${nomor} berhasil dibuat`)).toBeVisible();
    await expect(page.getByText('OPEN', { exact: true }).first()).toBeVisible();
    if (myProblem) expect(await ada(page, `/my-problem?q=${nomor}`, nomor), 'Dibuat Saya').toBeGreaterThan(0);
    expect(await ada(page, `/reports?q=${nomor}`, nomor), 'Problem List pembuat').toBeGreaterThan(0);

    await masuk(page, CITRA);
    expect(await ada(page, `/my-problem?tab=ditugaskan&q=${nomor}`, nomor), 'Ditugaskan ke Saya').toBeGreaterThan(0);
    expect(await ada(page, `/reports?q=${nomor}`, nomor), 'Problem List Engineering').toBeGreaterThan(0);
    expect(await totalDashboard(page)).toBe(sebelum + 1);

    // FIX-03: notifikasi membuka detail.
    await page.goto('/notifikasi');
    await page.getByRole('link', { name: new RegExp(nomor) }).first().click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(nomor);
  });

test('FIX-02: pelapor departemen lain ikut melihat (Leader departemen pelapor)', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { nomor } = await buatLaporan(page, { deskripsi: 'Uji FIX-02 departemen pelapor', picDept: 'Engineering', pic: 'Citra Handayani' });
  await masuk(page, AKUN.LEADER);
  expect(await ada(page, `/reports?q=${nomor}`, nomor)).toBeGreaterThan(0);
  await masuk(page, AKUN.LEADER_QC);
  expect(await ada(page, `/reports?q=${nomor}`, nomor)).toBe(0);
});

test('FIX-02: simpan gagal tetap di form tanpa kehilangan isian', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  await page.route('**/api/aksi/report.create', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false,"error":"Terjadi kesalahan di server. Coba lagi."}' }));
  await page.locator('#machineId').click();
  await page.locator('#machineId').fill('Press 110T-01');
  await page.getByRole('option', { name: 'Press 110T-01', exact: true }).click();
  // FRM-03: kategori penyebab wajib sebelum tombol simpan aktif.
  await pilihCombo(page, 'categoryId', 'Machine');
  await page.getByLabel(/^Deskripsi/).fill('Isian yang tidak boleh hilang');
  await page.getByRole('button', { name: 'LOW', exact: true }).click();
  await page.locator('#dueDate').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await page.locator('#picDepartmentIds').click();
  await page.getByRole('option', { name: 'Engineering', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
  await expect(page.getByText('Terjadi kesalahan di server. Coba lagi.')).toBeVisible();
  await expect(page).toHaveURL(/\/reports\/new/);
  await expect(page.getByLabel(/^Deskripsi/)).toHaveValue('Isian yang tidak boleh hilang');
});

test('FIX-03: laporan yang tidak ada dan yang tidak berhak diberi alasan', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/r-tidak-ada');
  await expect(page.getByText('Laporan ini sudah dihapus atau belum tersinkron. Coba muat ulang.')).toBeVisible();
  const { id } = await buatLaporan(page, { deskripsi: 'Uji FIX-03 akses ditolak', picDept: 'Maintenance' });
  await masuk(page, AKUN.LEADER_QC);
  await page.goto(`/reports/${id}`);
  await expect(page.getByText('Anda tidak punya akses ke laporan ini.')).toBeVisible();
});

test('FIX-04: PHM-LDR-005 ada di daftar akun demo dan bisa membuka halaman Leader', async ({ page }) => {
  await page.goto('/masuk');
  await page.getByText(/Akun demo/).click();
  await expect(page.getByRole('button', { name: /Citra Handayani.*PHM-LDR-005/ })).toBeVisible();
  await masuk(page, CITRA);
  await expect(page.getByTestId('kartu-user').first()).toContainText('Engineering');
  for (const url of ['/reports/new', '/my-problem', '/reports', '/dashboard', '/jarwo', '/mpr', '/analysis']) {
    await page.goto(url);
    await expect(page, url).not.toHaveURL(/tidak-berwenang|masuk/);
  }
  await page.goto('/reports?status=OPEN');
  await page.locator('a[data-detail]').filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DPR-');
});

test('FIX-04: sesi yang sudah tidak cocok dengan data → "Sesi tidak valid"', async ({ page, browser }) => {
  await masuk(page, 'PHM-KRY-007');
  const admin = await (await browser.newContext()).newPage();
  await masuk(admin, AKUN.ADMIN);
  const r = await aksi(admin, 'admin.user.save', { id: 'u-kry-007', nik: 'PHM-KRY-007', name: 'Ratna Dewantari', role: 'LEADER', departmentId: 'engineering', canManagePo: false });
  expect(r.status()).toBe(200);
  await page.goto('/my-problem');
  await expect(page).toHaveURL(/\/masuk\?alasan=sesi/);
  await expect(page.getByText('Sesi tidak valid, silakan masuk lagi.')).toBeVisible();
  await expect(page.getByText('Akses ditolak')).toHaveCount(0);
  expect((await page.context().cookies()).find((c) => c.name === 'phm_sesi')).toBeUndefined();
  await masuk(page, 'PHM-KRY-007');
  await expect(page.getByTestId('kartu-user').first()).toContainText(/Leader/i);
  // Kembalikan.
  await aksi(admin, 'admin.user.save', { id: 'u-kry-007', nik: 'PHM-KRY-007', name: 'Ratna Dewantari', role: 'KARYAWAN', departmentId: 'engineering', canManagePo: false });
});

test('FIX-05: Citra melapor atas nama anggota tim dari bagian 1 form', async ({ page }) => {
  await masuk(page, CITRA);
  await page.goto('/reports/new');
  const bagian1 = page.locator('section', { has: page.getByRole('heading', { name: 'Informasi Dasar' }) });
  await expect(bagian1.getByRole('group', { name: 'Dilaporkan oleh' })).toBeVisible();
  await expect(bagian1.getByRole('button', { name: 'Saya sendiri' })).toHaveAttribute('aria-pressed', 'true');
  await bagian1.getByRole('button', { name: 'Anggota tim' }).click();
  await page.locator('#reportedForId').click();
  const opsi = page.getByRole('listbox').getByRole('option');
  expect(await opsi.count()).toBeGreaterThanOrEqual(3);
  await expect(opsi.filter({ hasText: 'Citra Handayani' })).toHaveCount(0);
  await page.getByRole('option', { name: 'Bima Anggara' }).click();
  await page.keyboard.press('Escape');
  await page.locator('#machineId').click();
  await page.locator('#machineId').fill('Wire Cut WC-01');
  await page.getByRole('option', { name: 'Wire Cut WC-01', exact: true }).click();
  await pilihCombo(page, 'categoryId', 'Machine');
  await page.getByLabel(/^Deskripsi/).fill('Uji FIX-05 atas nama anggota');
  await page.getByRole('button', { name: 'MEDIUM', exact: true }).click();
  await page.locator('#dueDate').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await page.locator('#picDepartmentIds').click();
  await page.getByRole('option', { name: 'Maintenance', exact: true }).click();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await expect(page.locator('[data-riwayat="CREATED"]')).toContainText('Dibuat oleh Citra Handayani atas laporan Bima Anggara');
  await masuk(page, 'PHM-KRY-006');
  expect(await ada(page, `/my-problem?tab=atas-nama&q=${nomor}`, nomor)).toBeGreaterThan(0);
  const { items } = await (await page.request.get('/api/notifikasi')).json();
  expect(items.some((n: { title: string; reason: string }) => n.title.includes(nomor) && n.reason.includes('dicatat oleh Citra'))).toBe(true);
  for (const nik of [AKUN.KARYAWAN, AKUN.ADMIN]) {
    await masuk(page, nik);
    await page.goto('/reports/new');
    await expect(page.getByRole('group', { name: 'Dilaporkan oleh' })).toHaveCount(nik === AKUN.ADMIN ? 1 : 0);
  }
});
