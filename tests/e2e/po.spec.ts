import fs from 'node:fs';
import zlib from 'node:zlib';
import ExcelJS from 'exceljs';
import { expect, test, type Page } from '@playwright/test';
import { AKUN, aksi, masuk, tanpaGulirHorizontal } from './bantu';
import { buatLaporan, pilihCombo } from './alur';

async function notifPo(page: Page, nomor: string) {
  const { items } = await (await page.request.get('/api/notifikasi')).json();
  return items.filter((n: { title: string }) => n.title.includes(nomor)).length;
}

for (const [vp, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const)
  test(`PO-02: email contoh → periksa → pratinjau → terbitkan (${vp})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await masuk(page, AKUN.LEADER_PUR);
    await page.goto('/purchasing/po');
    await page.getByRole('link', { name: 'Buat PO dari Email' }).click();
    await expect(page.getByText('tidak membaca kotak masuk sungguhan')).toBeVisible();
    await page.getByRole('button', { name: 'Permintaan material' }).click();
    await expect(page.locator('#e-body')).toHaveValue(/Coil SPCC/);
    await page.getByRole('button', { name: 'Baca Email' }).click();
    await expect(page.locator('#po-mitra')).toHaveValue('CV Baja Prima Sentosa');
    await expect(page.getByTestId('baris-item')).toHaveCount(2);
    await expect(page.locator('#po-tenggat')).toHaveValue('2026-12-10');
    await expect(page.getByText('Diisi otomatis, periksa kembali')).toHaveCount(4);
    // Mengubah kolom menghapus tandanya.
    await page.locator('#po-mitra').fill('CV Baja Prima Sentosa Abadi');
    await expect(page.getByText('Diisi otomatis, periksa kembali')).toHaveCount(3);
    await page.getByRole('button', { name: 'Hapus item 2' }).click();
    await page.getByRole('button', { name: 'Tambah Item' }).click();
    await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
    await expect(page.getByText('Isi nama item.').first()).toBeVisible();
    await page.getByRole('button', { name: 'Hapus item 2' }).click();
    await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
    const surat = page.getByTestId('surat-po');
    await expect(surat).toContainText('PT PUTRA HATIM MANDIRI');
    await expect(surat).toContainText('CV Baja Prima Sentosa Abadi');
    await expect(surat).toContainText('7.250.000');
    await tanpaGulirHorizontal(page);
    await page.getByRole('button', { name: 'Terbitkan PO' }).click();
    await expect(page).toHaveURL(/\/purchasing\/po\/po-/);
    const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
    expect(nomor).toMatch(/^PO-PHM-\d{4}-\d{4}$/);
    await expect(page.getByText('DIKIRIM').first()).toBeVisible();
    await page.getByText('Sumber email asli').click();
    await expect(page.locator('pre')).toContainText('Menindaklanjuti kebutuhan Anda');
    await tanpaGulirHorizontal(page);

    // Penerima: pengelola PO lain + Pimpinan, bukan yang lain.
    for (const [nik, n] of [['PHM-KDP-007', 1], [AKUN.PIMPINAN, 1], [AKUN.KADEPT, 0], [AKUN.ADMIN, 0]] as const) {
      await masuk(page, nik);
      expect(await notifPo(page, nomor), nik).toBe(n);
    }
    await masuk(page, AKUN.LEADER_PUR);
  });

test('PO-03: draf → ubah → status berurutan, riwayat; Pimpinan hanya baca', async ({ page }) => {
  await masuk(page, AKUN.LEADER_PUR);
  await page.goto('/purchasing/po/new');
  await page.getByRole('button', { name: 'Suku cadang dies' }).click();
  await page.getByRole('button', { name: 'Baca Email' }).click();
  await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
  await page.getByRole('button', { name: 'Simpan Draf' }).click();
  await expect(page).toHaveURL(/\/purchasing\/po\/po-/);
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await expect(page.getByText('DRAFT').first()).toBeVisible();
  expect((await aksi(page, 'po.status', { id, status: 'SELESAI' })).status()).toBe(409);
  await page.getByRole('link', { name: 'Ubah Draf' }).click();
  await page.locator('#po-catatan').fill('Catatan baru');
  await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
  await page.getByRole('button', { name: 'Simpan Draf' }).click();
  await expect(page.getByTestId('surat-po')).toContainText('Catatan baru');

  for (const [tombol, status] of [['Terbitkan PO', 'DIKIRIM'], ['Tandai Dikonfirmasi', 'DIKONFIRMASI'], ['Tandai Selesai', 'SELESAI']] as const) {
    await page.getByRole('button', { name: tombol }).click();
    await page.getByRole('dialog').getByRole('button', { name: tombol }).click();
    await expect(page.getByText(`Status menjadi ${status}`)).toBeVisible();
  }
  await expect(page.locator('[data-riwayat-po="STATUS_PO"]')).toHaveCount(3);
  expect((await aksi(page, 'po.status', { id, status: 'DIBATALKAN' })).status()).toBe(409);

  await masuk(page, AKUN.PIMPINAN);
  await page.goto(`/purchasing/po/${id}`);
  await expect(page.getByTestId('surat-po')).toBeVisible();
  await page.goto('/purchasing/po/new');
  await expect(page).toHaveURL(/tidak-berwenang/);
  await masuk(page, AKUN.LEADER);
  await page.goto(`/purchasing/po/${id}`);
  await expect(page).toHaveURL(/tidak-berwenang/);
  expect((await aksi(page, 'po.create', { sourceEmail: null, supplierOrCustomer: 'CV Uji', items: [{ name: 'Baut', qty: 1, unit: 'pcs' }], dueDate: '2026-12-01', linkedReportIds: [], terbitkan: false })).status()).toBe(403);
});

test('PO-02: unggah .eml, .txt, PDF', async ({ page }) => {
  await masuk(page, AKUN.LEADER_PUR);
  await page.goto('/purchasing/po/new');
  const f = page.getByTestId('berkas-email');
  await f.setInputFiles({ name: 'a.eml', mimeType: 'message/rfc822', buffer: Buffer.from('From: CV Uji <x@y.example>\r\nSubject: PO XY-123\r\nDate: Tue, 24 Nov 2026 08:30:00 +0700\r\n\r\n- 10 pcs Baut M8') });
  await expect(page.locator('#e-subject')).toHaveValue('PO XY-123');
  await expect(page.locator('#e-body')).toHaveValue('- 10 pcs Baut M8');
  await f.setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('25 kg Kawat Las') });
  await expect(page.locator('#e-body')).toHaveValue('25 kg Kawat Las');
  const isi = zlib.deflateSync(Buffer.from('BT /F1 12 Tf 50 700 Td (40 roll Kawat Las CO2) Tj 0 -20 Td (Tenggat 12/12/2026) Tj ET'));
  const pdf = Buffer.concat([Buffer.from(`%PDF-1.4\n4 0 obj\n<< /Length ${isi.length} /Filter /FlateDecode >>\nstream\n`), isi, Buffer.from('\nendstream\nendobj\n%%EOF')]);
  await f.setInputFiles({ name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.locator('#e-body')).toHaveValue('40 roll Kawat Las CO2\nTenggat 12/12/2026');
  await f.setInputFiles({ name: 'pindai.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 tanpa teks') });
  await expect(page.getByText('PDF ini tidak memuat teks yang bisa dibaca')).toBeVisible();
  await f.setInputFiles({ name: 'a.docx', mimeType: 'application/octet-stream', buffer: Buffer.from('x') });
  await expect(page.getByText('Pilih berkas .eml, .txt, atau PDF.')).toBeVisible();
});

test('PO-04: DPR ↔ PO', async ({ page }) => {
  await masuk(page, AKUN.LEADER_PUR);
  await page.goto('/reports/new');
  await pilihCombo(page, 'machineId', 'Rak Material R-12');
  await pilihCombo(page, 'categoryId', 'Material');
  await page.getByLabel(/^Deskripsi/).fill('Coil datang berkarat di sisi luar');
  await page.getByRole('button', { name: 'HIGH', exact: true }).click();
  await page.locator('#dueDate').fill(new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  await pilihCombo(page, 'picDepartmentIds', 'Purchasing');
  await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  const dpr = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await page.getByRole('link', { name: 'Buat PO' }).click();
  await page.getByRole('button', { name: 'Lewati, isi manual' }).click();
  await expect(page.getByLabel('Terpilih')).toContainText(dpr);
  await page.locator('#po-mitra').fill('CV Baja Prima Sentosa');
  await page.getByLabel('Nama / part').fill('Coil pengganti');
  await page.getByLabel('Jumlah', { exact: true }).fill('300');
  await page.locator('#po-tenggat').fill('2026-12-15');
  await page.getByRole('button', { name: 'Lihat Pratinjau' }).click();
  await page.getByRole('button', { name: 'Terbitkan PO' }).click();
  await expect(page).toHaveURL(/\/purchasing\/po\/po-/);
  const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await page.getByRole('link', { name: dpr }).click();
  await expect(page.getByRole('link', { name: nomor })).toBeVisible();
  // Yang tidak berhak PO tidak melihat bagian ini.
  await masuk(page, AKUN.KADEPT);
  await expect(page.getByText('PO terkait')).toHaveCount(0);
});

test('PO-01: cari, filter, kembali', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/purchasing/po?status=DRAFT');
  await expect(page.locator('tr[data-po]').first()).toBeVisible();
  for (const t of await page.locator('tr[data-po]').allInnerTexts()) expect(t).toContain('DRAFT');
  await page.locator('tr[data-po]').first().getByRole('link').click();
  await expect(page).toHaveURL(/\/purchasing\/po\/po-/);
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page).toHaveURL(/\/purchasing\/po\?status=DRAFT/);
});

test('PO-01: export Excel mengikuti filter; tanpa akses PO ditolak', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/purchasing/po?status=DRAFT');
  const terlihat = await page.locator('tr[data-po]').count();
  const [unduh] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export Excel' }).click()]);
  expect(unduh.suggestedFilename()).toBe('PHM-ONE_Purchase-Order_semua-periode.xlsx');
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(fs.readFileSync(await unduh.path()) as unknown as ArrayBuffer);
  const ws = wb.worksheets[0];
  expect(ws.name).toBe('Purchase Order');
  // Berkas memuat seluruh hasil filter, jadi barisnya tidak boleh kurang dari
  // yang terlihat di halaman pertama.
  expect(ws.rowCount - 1).toBeGreaterThanOrEqual(terlihat);
  const kol = (ws.getRow(1).values as string[]).findIndex((v) => v === 'Status');
  expect(new Set(ws.getColumn(kol).values.slice(2))).toEqual(new Set(['DRAFT']));
  // Tenggat benar-benar sel tanggal, bukan teks.
  const kTenggat = (ws.getRow(1).values as string[]).findIndex((v) => v === 'Tenggat');
  expect(ws.getColumn(kTenggat).numFmt).toBe('dd/mm/yyyy');
  await masuk(page, AKUN.KARYAWAN);
  expect((await page.request.get('/api/export/po')).status()).toBe(403);
});

test('DPR-DET-04/05: bagikan, apresiasi, subscribe', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/reports?status=COMPLETED&pic=u-kry-001');
  await page.locator('a[data-detail]').filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DPR-');
  const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  await page.getByRole('button', { name: 'Bagikan' }).click();
  await expect(page.getByText('Tautan dan ringkasan disalin')).toBeVisible();
  const teks = await page.evaluate(() => navigator.clipboard.readText());
  expect(teks).toContain(`${nomor} (COMPLETED)`);
  expect(teks).toContain('PIC:');
  expect(teks).toContain('/reports/r-');

  const a = page.getByRole('button', { name: /^Apresiasi/ });
  const n = Number((await a.innerText()).match(/\d+/)![0]);
  const arah = (await a.getAttribute('aria-pressed')) === 'true' ? -1 : 1;
  await a.click();
  await expect(a).toContainText(`(${n + arah})`);
  await a.click();
  await expect(a).toContainText(`(${n})`);

  const s = page.getByRole('button', { name: /ubscribe PIC Rina Kusuma|subscribe Rina Kusuma/ });
  await s.click();
  await expect(page.getByRole('button', { name: 'Berhenti subscribe Rina Kusuma' })).toBeVisible();
  await page.getByRole('button', { name: 'Berhenti subscribe Rina Kusuma' }).click();
  await expect(page.getByRole('button', { name: 'Subscribe PIC Rina Kusuma' })).toBeVisible();

  await masuk(page, AKUN.KARYAWAN);
  const { id } = await buatLaporan(page, { deskripsi: 'Uji apresiasi hanya untuk COMPLETED', picDept: 'Maintenance' });
  expect((await aksi(page, 'reaction.toggle', { id })).status()).toBe(403);
});

test('DPR-ARC-01 & koreksi Admin', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/reports?status=COMPLETED&urut=tertua');
  await page.locator('a[data-detail]').filter({ visible: true }).first().click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DPR-');
  const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();
  const id = new URL(page.url()).pathname.split('/').pop()!;
  await page.getByRole('button', { name: 'Koreksi Admin' }).click();
  await page.locator('#k-act').fill('Tindakan setelah dikoreksi Admin');
  await page.locator('#k-alasan').fill('Salah ketik');
  await page.getByRole('button', { name: 'Simpan Koreksi' }).click();
  await expect(page.getByText('Koreksi disimpan')).toBeVisible();
  await expect(page.getByText('Tindakan setelah dikoreksi Admin').first()).toBeVisible();
  await expect(page.getByText('COMPLETED', { exact: true }).first()).toBeVisible();
  await page.goto(`/admin/audit?aksi=KOREKSI_ADMIN&q=${nomor}`);
  await expect(page.locator('tr[data-audit="KOREKSI_ADMIN"]').first()).toContainText('Salah ketik');

  await page.goto(`/reports/${id}`);
  await page.getByRole('button', { name: 'Arsipkan' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Arsipkan' }).click();
  await expect(page.getByText('Diarsipkan', { exact: true })).toBeVisible();
  await page.goto(`/reports?q=${nomor}`);
  await expect(page.getByRole('heading', { name: 'Tidak ada laporan yang cocok' })).toBeVisible();
  await page.goto(`/reports?arsip=1&q=${nomor}`);
  await expect(page.locator(`tr[data-baris="${nomor}"]`)).toBeVisible();
  await masuk(page, AKUN.KADEPT_ENG);
  expect((await aksi(page, 'report.correct', { id, description: 'coba koreksi oleh kadept', actionDescription: 'x', priority: 'LOW', categoryId: null, alasan: 'coba' })).status()).toBe(403);
});

test('MPR-04: Excel dan PNG; Karyawan tanpa Excel', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/mpr');
  const [x] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Export Excel' }).click()]);
  expect(x.suggestedFilename()).toMatch(/^PHM-ONE_MPR_Semua-Departemen_\d{4}-\d{2}\.xlsx$/);
  const [p] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Unduh gambar' }).click()]);
  expect(p.suggestedFilename()).toMatch(/^best-performance-.*\.png$/);
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/mpr');
  await expect(page.getByRole('link', { name: 'Export Excel' })).toHaveCount(0);
  expect((await page.request.get('/api/export/mpr')).status()).toBe(403);
});

test('NOTIF-04: jenis yang dimatikan tidak dikirim; yang wajib tetap', async ({ page }) => {
  await masuk(page, 'PHM-KRY-009');
  await page.goto('/notifikasi');
  await expect(page.getByLabel('Ditugaskan sebagai PIC')).toBeDisabled();
  await page.getByLabel('Laporan baru untuk departemen saya').uncheck();
  await page.getByRole('button', { name: 'Simpan Preferensi' }).click();
  await expect(page.getByText('Preferensi disimpan')).toBeVisible();
  await masuk(page, AKUN.LEADER);
  const a = await buatLaporan(page, { deskripsi: 'Uji preferensi notifikasi mati', picDept: 'Maintenance' });
  const b = await buatLaporan(page, { deskripsi: 'Uji preferensi notifikasi wajib', picDept: 'Maintenance', pic: 'Tomi Hidayanto' });
  await masuk(page, 'PHM-KRY-009');
  expect(await notifPo(page, a.nomor)).toBe(0);
  expect(await notifPo(page, b.nomor)).toBe(1);
  // Kembalikan preferensi agar tidak memengaruhi uji lain.
  expect((await aksi(page, 'notifikasi.preferensi', { disabled: [] })).ok()).toBe(true);
});

test('NOTIF-03: tombol aktifkan notifikasi browser', async ({ page, context }) => {
  await context.grantPermissions(['notifications']);
  await masuk(page, AKUN.KADEPT_QC);
  await page.goto('/notifikasi');
  await page.getByRole('button', { name: 'Aktifkan notifikasi' }).click();
  await expect(page.getByRole('button', { name: 'Matikan notifikasi browser' })).toBeVisible();
});

test('ADM-04: pengaturan Bheesa simulasi, tanpa permintaan keluar', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  const keluar: string[] = [];
  // Port aplikasinya bisa digeser lewat PW_PORT, jadi yang diperiksa host-nya,
  // bukan satu nomor port yang ditulis tetap.
  page.on('request', (r) => !/^(https?:\/\/localhost:\d+\/|data:)/.test(r.url()) && keluar.push(r.url()));
  await page.goto('/admin/pengaturan');
  await page.getByRole('button', { name: 'Uji sambungan' }).click();
  await expect(page.getByText('URL webhook masih kosong')).toBeVisible();
  await page.locator('#s-webhook').fill('bukan url');
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.locator('#s-webhook-ket')).toContainText('http');
  await page.locator('#s-webhook').fill('https://contoh.example/webhook');
  await page.getByRole('button', { name: 'Uji sambungan' }).click();
  await expect(page.getByText('Tidak ada pesan sungguhan yang dikirim.')).toBeVisible();
  await page.getByRole('button', { name: 'Simpan' }).click();
  await expect(page.getByText('Disimpan', { exact: true })).toBeVisible();
  expect(keluar).toEqual([]);
});

test('DASH-05 & HELP-03', async ({ page }) => {
  await masuk(page, AKUN.KADEPT);
  await page.getByRole('link', { name: 'Buka Laporan Jarwo' }).click();
  await expect(page).toHaveURL(/\/jarwo\?status=belum-ditangani&dept=produksi/);
  await page.goto('/reports/new');
  for (const l of ['Priority', 'Dampak', 'Jenis Laporan']) {
    await page.getByRole('button', { name: `Bantuan: ${l}` }).click();
    await expect(page.getByRole('note').filter({ hasText: ':' }).last()).toBeVisible();
  }
});
