import fs from 'node:fs';
import ExcelJS from 'exceljs';
import { expect, test } from '@playwright/test';
import { buatLaporan, foto, mulaiTangani, pilihCombo } from './alur';
import { AKUN, aksi, masuk, tanpaGulirHorizontal } from './bantu';

test('DPR-FORM-02: lapor atas nama anggota tim', async ({ page }) => {
  await masuk(page, AKUN.LEADER);
  await page.goto('/reports/new');
  await page.getByRole('button', { name: 'Anggota tim' }).click();
  await pilihCombo(page, 'reportedForId', 'Rina Kusuma');
  await pilihCombo(page, 'machineId', 'Press 110T-02');
  await pilihCombo(page, 'categoryId', 'Machine');
  await page.getByLabel(/^Deskripsi/).fill('Uji lapor atas nama anggota tim');
  await page.getByRole('button', { name: 'LOW', exact: true }).click();
  await page.locator('#dueDate').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await pilihCombo(page, 'picDepartmentIds', 'Maintenance');
  await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await expect(page.locator('[data-riwayat="CREATED"]')).toContainText('Dibuat oleh Bayu Pratama atas laporan Rina Kusuma');

  await masuk(page, AKUN.KARYAWAN);
  const { items } = await (await page.request.get('/api/notifikasi')).json();
  expect(items.find((n: { title: string }) => n.title.includes(nomor)).reason).toBe('Laporan Anda dicatat oleh Bayu Pratama');
  await page.goto('/my-problem?tab=atas-nama');
  await expect(page.locator(`tr[data-baris="${nomor}"]`)).toBeVisible();
  // Karyawan tidak punya pilihan ini dan server menolak.
  await page.goto('/reports/new');
  await expect(page.getByText('Dilaporkan oleh')).toHaveCount(0);
  const isi = { tanggal: '2026-11-01', jam: '08:00', locationId: null, machineId: 'press-110t-01', categoryId: 'machine', dampak: [], description: 'Uji server langsung', priority: 'LOW', jenis: 'MASALAH', dueDate: '2026-12-31', picDepartmentIds: ['maintenance'], picUserIds: [], media: [] };
  expect((await aksi(page, 'report.create', { ...isi, reportedForId: 'u-kry-002' })).status()).toBe(403);
  await masuk(page, AKUN.LEADER);
  expect((await aksi(page, 'report.create', { ...isi, reportedForId: 'u-kry-004' })).status()).toBe(403); // beda departemen
});

test('DPR-FORM-04: draf otomatis, lanjutkan, dan tidak masuk daftar', async ({ page }) => {
  await masuk(page, 'PHM-KRY-003');
  await page.goto('/reports/new');
  await page.getByLabel(/^Deskripsi/).fill('Draf yang belum selesai diketik');
  await page.getByRole('button', { name: 'HIGH', exact: true }).click();
  await expect(page.getByTestId('draf-tersimpan')).toBeVisible({ timeout: 8000 });
  await page.goto('/reports?q=Draf yang belum');
  await expect(page.getByRole('heading', { name: 'Tidak ada laporan yang cocok' })).toBeVisible();
  await page.goto('/reports/new');
  const tawaran = page.getByRole('region', { name: 'Draf tersimpan' });
  await expect(tawaran).toContainText(/Lanjutkan draf terakhir \(\d\d\.\d\d\)\?/);
  await tawaran.getByRole('button', { name: 'Lanjutkan' }).click();
  await expect(page.getByLabel(/^Deskripsi/)).toHaveValue('Draf yang belum selesai diketik');
  await expect(page.getByRole('button', { name: 'HIGH', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // Draf per pengguna: akun lain di perangkat yang sama tidak melihatnya.
  await masuk(page, 'PHM-KRY-002');
  await page.goto('/reports/new');
  await expect(page.getByRole('region', { name: 'Draf tersimpan' })).toHaveCount(0);
  await masuk(page, 'PHM-KRY-003');
  await page.goto('/reports/new');
  await page.getByRole('button', { name: 'Mulai baru' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'New Problem' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Draf tersimpan' })).toHaveCount(0);
});

test('DPR-FORM-05: ubah saat OPEN, tercatat lama → baru; terkunci setelah ditangani', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { id } = await buatLaporan(page, { deskripsi: 'Uji ubah laporan saat OPEN', picDept: 'Maintenance' });
  // ALR-09: Ubah Laporan kini terlihat langsung, tidak lagi hanya di menu "Aksi lainnya".
  await page.getByRole('link', { name: 'Ubah Laporan' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/edit/);
  await page.getByRole('button', { name: 'HIGH', exact: true }).click();
  await page.getByRole('button', { name: 'Simpan Perubahan' }).filter({ visible: true }).click();
  await expect(page.locator('[data-riwayat="UPDATED"]')).toContainText('Priority: MEDIUM → HIGH');
  await masuk(page, AKUN.LEADER_MTC);
  await page.goto(`/reports/${id}/edit`);
  await expect(page).toHaveURL(/tidak-berwenang/);
  await mulaiTangani(page, id);
  await masuk(page, AKUN.KARYAWAN);
  await page.goto(`/reports/${id}/edit`);
  await expect(page).toHaveURL(/tidak-berwenang/);
});

test('DPR-LIST-05: export Excel sesuai filter dan lingkup; Karyawan 403', async ({ page }) => {
  await masuk(page, AKUN.LEADER_QC);
  await page.goto('/reports?status=OPEN');
  const total = Number((await page.locator('[aria-live="polite"]').first().innerText()).match(/[\d.]+/)![0].replace('.', ''));
  const [unduh] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export Excel' }).click()]);
  expect(unduh.suggestedFilename()).toBe('PHM-ONE_Problem-Report_QC-Proses_semua-periode.xlsx');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(fs.readFileSync(await unduh.path()) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  expect(ws.rowCount - 1).toBe(total);
  const judul = (ws.getRow(1).values as string[]).findIndex((v) => v === 'Status');
  expect(judul).toBeGreaterThan(0);
  const status = ws.getColumn(judul).values.slice(2);
  expect(new Set(status)).toEqual(new Set(['OPEN']));
  await masuk(page, AKUN.KARYAWAN);
  expect((await page.request.get('/api/export/reports')).status()).toBe(403);
  expect((await page.request.get('/api/export/audit')).status()).toBe(403);
  await page.goto('/reports');
  await expect(page.getByRole('link', { name: 'Export Excel' })).toHaveCount(0);
});

test('JRW: sebaran, filter, petakan, jadikan DPR', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/jarwo');
  await expect(page.locator('tr[data-jarwo]').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Petakan' })).toHaveCount(0);
  expect((await aksi(page, 'jarwo.map', { id: 'j-001', departmentId: 'produksi' })).status()).toBe(403);

  await masuk(page, AKUN.KADEPT);
  await page.goto('/jarwo');
  await page.getByRole('navigation', { name: 'Sebaran departemen' }).getByRole('link', { name: /Belum dipetakan/ }).click();
  await expect(page).toHaveURL(/dept=belum/);
  const baris = page.locator('tr[data-jarwo]').first();
  const nomor = (await baris.getAttribute('data-jarwo'))!;
  await baris.getByRole('button', { name: 'Petakan' }).click();
  const d = page.getByRole('dialog', { name: `Petakan ${nomor} ke departemen?` });
  await expect(d).toContainText('Produksi');
  await d.getByRole('button', { name: 'Petakan' }).click();
  await expect(page.getByText('Dipetakan', { exact: true })).toBeVisible();

  await page.goto(`/jarwo?q=${nomor}`);
  await expect(page.locator(`tr[data-jarwo="${nomor}"]`)).toContainText('Produksi');
  await page.locator(`tr[data-jarwo="${nomor}"]`).getByRole('link', { name: 'Buat DPR' }).click();
  await expect(page.getByText(`Dibuat dari Laporan Jarwo ${nomor}`)).toBeVisible();
  await expect(page.getByLabel(/^Deskripsi/)).not.toHaveValue('');
  await pilihCombo(page, 'machineId', 'Meja Inspeksi MI-02');
  await pilihCombo(page, 'categoryId', 'Quality');
  await page.locator('#dueDate').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  if (await page.getByRole('button', { name: 'CRITICAL', exact: true, pressed: true }).count()) {
    await page.getByTestId('FOTO_BEFORE-galeri').setInputFiles(foto());
    await expect(page.getByLabel('Selesai diunggah')).toBeVisible();
  }
  await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  await expect(page.getByText(`Jarwo ${nomor}`)).toBeVisible();
  const dpr = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await page.goto(`/jarwo?q=${nomor}`);
  await expect(page.locator(`tr[data-jarwo="${nomor}"]`).getByRole('link', { name: dpr })).toBeVisible();
  await expect(page.locator(`tr[data-jarwo="${nomor}"]`).getByRole('link', { name: 'Buat DPR' })).toHaveCount(0);
  await page.goto('/my-problem?sumber=JARWO');
  await expect(page.locator(`tr[data-baris="${dpr}"]`)).toBeVisible();
});

test('ANL-01: periode, KPI, panel', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  await page.goto('/analysis');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Analysis · Departemen Produksi');
  await page.getByRole('link', { name: 'Bulanan' }).click();
  await expect(page).toHaveURL(/mode=bulanan/);
  for (const t of ['Tren per hari', 'Top kategori', 'Ringkasan harian', 'Masalah berulang', 'Performa per departemen']) await expect(page.getByRole('heading', { name: t })).toBeVisible();
  await page.locator('[data-kpi="Completion rate"]').click();
  await expect(page.getByTestId('panel-laporan')).toBeVisible();
});

test('ADM-01: tambah, ubah, hapus diblokir bila dipakai, tercatat di audit', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/master?tab=category');
  await page.getByLabel('Kategori baru').fill('Kategori Uji');
  await page.getByRole('button', { name: 'Tambah' }).click();
  const b = page.locator('[data-master="Kategori Uji"]');
  await expect(b).toBeVisible();
  await b.getByRole('button', { name: 'Ubah' }).click();
  await page.getByLabel('Nama Kategori Uji').fill('Kategori Uji Baru');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('[data-master="Kategori Uji Baru"]')).toBeVisible();
  expect((await aksi(page, 'admin.master.save', { tipe: 'category', name: 'dies' })).status()).toBe(422);

  const dies = page.locator('[data-master="Dies"]');
  await dies.getByRole('button', { name: 'Hapus Dies' }).click();
  await expect(page.getByText('Tidak bisa dihapus karena masih dipakai laporan. Nonaktifkan saja.')).toBeVisible();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Hapus' })).toBeDisabled();
  expect((await aksi(page, 'admin.master.delete', { tipe: 'category', id: 'dies' })).status()).toBe(409);
  await page.getByRole('button', { name: 'Kembali' }).click();

  await page.locator('[data-master="Kategori Uji Baru"]').getByRole('button', { name: /^Hapus/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Hapus' }).click();
  await expect(page.locator('[data-master="Kategori Uji Baru"]')).toHaveCount(0);

  await page.goto('/admin/audit?q=Kategori Uji');
  for (const a of ['TAMBAH_MASTER', 'UBAH_MASTER', 'HAPUS_MASTER']) await expect(page.locator(`tr[data-audit="${a}"]`).first()).toBeVisible();
  await expect(page.locator('tr[data-audit="UBAH_MASTER"]').first()).toContainText('Kategori Uji → Kategori Uji Baru');

  await masuk(page, AKUN.KADEPT);
  for (const a of ['admin.master.save', 'admin.master.delete', 'admin.user.save', 'admin.user.reset', 'admin.user.status'])
    expect((await aksi(page, a, { tipe: 'category', id: 'dies', name: 'Nama Uji', status: 'INACTIVE', nik: 'PHM-XXX-001', role: 'ADMIN', departmentId: 'hrd', canManagePo: true })).status(), a).toBe(403);
});

test('ADM-02: tambah, ubah role, nonaktif, buka kunci, reset; admin terakhir dijaga', async ({ page, browser }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/pengguna');
  await page.getByRole('button', { name: 'Tambah Pengguna' }).click();
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Nama minimal 3 karakter.')).toBeVisible();
  await page.locator('#p-nik').fill('PHM-KRY-090');
  await page.locator('#p-name').fill('Pengguna Uji');
  await page.locator('#p-role').selectOption('KARYAWAN');
  await page.locator('#p-dept').selectOption('hrd');
  await page.getByRole('button', { name: 'Simpan' }).click();
  const sandi = await page.getByTestId('sandi-awal').innerText();
  expect(sandi).toMatch(/^[a-z0-9]{10}$/);
  await page.getByRole('button', { name: 'Sudah dicatat' }).click();

  const ctx = await browser.newContext();
  const lain = await ctx.newPage();
  const login = async (s: string) => {
    await lain.goto('/masuk');
    await lain.getByLabel('NIK', { exact: true }).fill('PHM-KRY-090');
    await lain.getByLabel('Kata sandi', { exact: true }).fill(s);
    await lain.getByRole('button', { name: 'Masuk', exact: true }).click();
  };
  await login(sandi);
  await expect(lain).toHaveURL(/dashboard/);

  // Ubah role → sesi lama gugur.
  await page.goto('/admin/pengguna?q=PHM-KRY-090');
  const b = page.locator('[data-pengguna="PHM-KRY-090"]');
  await b.getByRole('button', { name: 'Ubah' }).click();
  await page.locator('#p-role').selectOption('LEADER');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(b).toContainText('Leader · HRD');
  await lain.goto('/dashboard');
  await expect(lain).toHaveURL(/\/masuk/);

  // Kunci 5× gagal, lalu dibuka Admin.
  for (let i = 0; i < 5; i++) await lain.request.post('/api/auth/masuk', { data: { nik: 'PHM-KRY-090', sandi: 'salah' } });
  await page.reload();
  await expect(b).toContainText('Terkunci');
  await b.getByRole('button', { name: 'Buka Kunci' }).click();
  await expect(b).toContainText('Aktif');

  await b.getByRole('button', { name: 'Reset Sandi' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Reset Sandi' }).click();
  const baru = await page.getByTestId('sandi-awal').innerText();
  await page.getByRole('button', { name: 'Sudah dicatat' }).click();
  await login(sandi);
  await expect(lain.getByText('NIK atau kata sandi salah.')).toBeVisible();
  await login(baru);
  await expect(lain).toHaveURL(/dashboard/);

  await b.getByRole('button', { name: 'Nonaktifkan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Nonaktifkan' }).click();
  await expect(b).toContainText('Nonaktif');
  await lain.goto('/dashboard');
  await expect(lain).toHaveURL(/\/masuk/);
  await ctx.close();

  const r = await aksi(page, 'admin.user.save', { id: 'u-adm-001', nik: 'PHM-ADM-001', name: 'Admin Sistem', role: 'KARYAWAN', departmentId: 'general-affair', canManagePo: false });
  expect(r.status()).toBe(409);
  expect((await r.json()).error).toContain('Administrator aktif terakhir');
  expect((await aksi(page, 'admin.user.status', { id: 'u-adm-001', status: 'INACTIVE' })).status()).toBe(409);
});

test('ADM-03: audit filter & export', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/admin/audit?aksi=LOGIN_BERHASIL');
  await expect(page.locator('tr[data-audit]').first()).toBeVisible();
  expect(await page.locator('tr[data-audit]:not([data-audit="LOGIN_BERHASIL"])').count()).toBe(0);
  const [u] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export Excel' }).click()]);
  expect(u.suggestedFilename()).toMatch(/^PHM-ONE_Audit_.*\.xlsx$/);
});

test('AUTH-02: ganti kata sandi', async ({ page }) => {
  await masuk(page, 'PHM-KRY-014');
  await page.goto('/ganti-sandi?next=/my-problem');
  await page.locator('#lama').fill('salahsekali');
  await page.locator('#baru').fill('pendek');
  await page.locator('#konfirmasi').fill('beda');
  await page.getByRole('button', { name: 'Ganti Kata Sandi' }).click();
  await expect(page.getByText('Minimal 8 karakter.', { exact: true })).toBeVisible();
  await page.locator('#baru').fill('sandibaru123');
  await page.locator('#konfirmasi').fill('sandibaru123');
  await expect(page.getByText('Kekuatan: Cukup')).toBeVisible();
  await page.getByRole('button', { name: 'Ganti Kata Sandi' }).click();
  await expect(page.getByText('Kata sandi lama salah.')).toBeVisible();
  await page.locator('#lama').fill('demo1234');
  await page.getByRole('button', { name: 'Ganti Kata Sandi' }).click();
  await expect(page.getByText('Kata sandi diganti')).toBeVisible();
  await expect(page).toHaveURL(/\/my-problem/);
  const coba = await page.request.post('/api/auth/masuk', { data: { nik: 'PHM-KRY-014', sandi: 'demo1234' } });
  expect(coba.status()).toBe(401);
});

test('UI-06 & NFR-02: ukuran Besar dan gelap bertahan; tanpa gulir horizontal 360–1920px', async ({ page }) => {
  test.setTimeout(120_000);
  await masuk(page, AKUN.ADMIN);
  await page.getByRole('button', { name: 'Tampilan & sandi' }).click();
  await page.getByRole('button', { name: 'Besar' }).click();
  await page.getByRole('button', { name: 'Gelap' }).click();
  await page.reload();
  expect(await page.evaluate(() => [document.documentElement.dataset.teks, document.documentElement.classList.contains('dark')])).toEqual(['besar', true]);
  for (const w of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width: w, height: 900 });
    for (const url of ['/dashboard', '/reports', '/reports/new', '/jarwo', '/mpr', '/analysis', '/admin/master', '/admin/pengguna', '/admin/audit', '/admin/pengaturan', '/bantuan', '/notifikasi', '/purchasing/po', '/purchasing/po/new', '/purchasing/po/po-2']) {
      await page.goto(url);
      await tanpaGulirHorizontal(page);
    }
  }
});

test('MEDIA-03: Video After hanya oleh PIC saat ON PROGRESS', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { id } = await buatLaporan(page, { deskripsi: 'Uji Video After oleh PIC', picDept: 'Maintenance' });
  const media = { id: crypto.randomUUID(), kind: 'VIDEO_AFTER', mimeType: 'video/mp4', sizeBytes: 1000 };
  expect((await aksi(page, 'media.add', { reportId: id, media })).status()).toBe(403);
  await masuk(page, AKUN.LEADER_MTC);
  expect((await aksi(page, 'media.add', { reportId: id, media })).status()).toBe(403); // masih OPEN
  await mulaiTangani(page, id);
  expect((await aksi(page, 'media.add', { reportId: id, media: { ...media, sizeBytes: 101 * 1024 * 1024 } })).status()).toBe(422);
  expect((await aksi(page, 'media.add', { reportId: id, media: { ...media, durationSec: 75 } })).status()).toBe(422);
  await page.getByTestId('VIDEO_AFTER-galeri').setInputFiles({ name: 'after.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(6 * 1024 * 1024) });
  await expect(page.getByRole('button', { name: /^Hapus Video after/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('[data-riwayat="MEDIA_ADDED"]')).toContainText('Video After');
});
