import { expect, test } from '@playwright/test';
import { ajukanSelesai, buatLaporan, foto, mulaiTangani, pilihCombo } from './alur';
import { AKUN, aksi, masuk, tanpaGulirHorizontal, teksTenang } from './bantu';

test.describe('buat → tangani → ajukan', () => {
  for (const [nama, viewport] of [['desktop', { width: 1440, height: 900 }], ['mobile', { width: 390, height: 844 }]] as const) {
    test(nama, async ({ page }) => {
      await page.setViewportSize(viewport);
      await masuk(page, AKUN.KARYAWAN);
      const { id, nomor } = await buatLaporan(page, { deskripsi: `Uji alur ${nama}: suara kasar pada mesin`, picDept: 'Engineering', pic: 'Bima Anggara' });
      expect(nomor).toMatch(/^DPR-\d{6}-\d{4}$/);
      await expect(page.getByText(`${nomor} berhasil dibuat`)).toBeVisible();
      await tanpaGulirHorizontal(page);
      // Pelapor bukan PIC: tidak ada aksi penanganan.
      await expect(page.getByRole('button', { name: 'Mulai Tangani' })).toHaveCount(0);

      await masuk(page, 'PHM-KRY-006');
      await mulaiTangani(page, id);
      await ajukanSelesai(page, id);
      await expect(page.getByText('MENUNGGU VALIDASI').first()).toBeVisible();
      await expect(page.getByText(/Menunggu validasi Kadept Fajar Nugroho/).filter({ visible: true })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ajukan Selesai' })).toHaveCount(0);
      // Identitas dari sesi.
      if (nama === 'desktop') await expect(page.locator('[data-riwayat="SUBMITTED_FOR_VALIDATION"]')).toContainText('Bima Anggara');
    });
  }
});

test('DPR-FORM-03: tombol nonaktif dengan alasan, klik menggulir ke kolom kosong', async ({ page }) => {
  await masuk(page, AKUN.LEADER);
  await page.goto('/reports/new');
  const simpan = page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true });
  await expect(simpan).toBeDisabled();
  const alasan = page.locator('#alasan-simpan').filter({ visible: true });
  // FRM-03: Kategori ikut daftar kolom wajib.
  await expect(alasan).toHaveText('Lengkapi 6 kolom wajib: Mesin, Kategori, Deskripsi, Priority, PIC Department, Target selesai.');
  await alasan.click();
  await expect(page.locator('#machineId')).toBeFocused();
  await page.keyboard.press('Escape');
  await pilihCombo(page, 'machineId', 'Press 200T-01');
  await page.getByLabel(/^Deskripsi/).fill('Pendek');
  await page.locator('#dueDate').fill('2020-01-01');
  await expect(page.getByText('Deskripsi minimal 10 karakter.').first()).toBeVisible();
  await expect(page.getByText('Target selesai tidak boleh sebelum tanggal laporan.')).toBeVisible();
  await page.getByRole('button', { name: 'CRITICAL', exact: true }).click();
  await expect(alasan).toContainText('Foto Before');
  // Mesin difilter Line/Area: memilih mesin mengisi area-nya.
  await expect(page.locator('#locationId')).toHaveValue('Line Stamping A');
});

test('DPR-FORM-03: server menolak isian tak lengkap dan identitas dari form diabaikan', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const dasar = {
    tanggal: '2026-11-01', jam: '08:00', locationId: null, machineId: 'press-110t-01', categoryId: 'machine', dampak: [], description: 'Uji server langsung',
    priority: 'LOW', jenis: 'MASALAH', dueDate: '2026-12-31', picDepartmentIds: ['maintenance'], picUserIds: [], media: [],
  };
  expect((await aksi(page, 'report.create', { ...dasar, machineId: '' })).status()).toBe(422);
  // FRM-03: kategori penyebab wajib, dan "Lainnya" wajib berketerangan.
  expect((await aksi(page, 'report.create', { ...dasar, categoryId: '' })).status()).toBe(422);
  expect((await aksi(page, 'report.create', { ...dasar, categoryId: 'lainnya' })).status()).toBe(422);
  // FRM-01: tanggal kejadian tidak boleh di masa depan.
  expect((await aksi(page, 'report.create', { ...dasar, tanggal: '2099-01-01', dueDate: '2099-12-31' })).status()).toBe(422);
  expect((await aksi(page, 'report.create', { ...dasar, priority: 'CRITICAL' })).status()).toBe(422);
  expect((await aksi(page, 'report.create', { ...dasar, dueDate: '2026-10-01' })).status()).toBe(422);
  expect((await aksi(page, 'report.create', { ...dasar, picUserIds: ['u-kry-004'] })).status()).toBe(422);
  const r = await aksi(page, 'report.create', { ...dasar, createdById: 'u-adm-001', departmentId: 'hrd', status: 'COMPLETED' });
  expect(r.status()).toBe(200);
  const { id } = (await r.json()).data;
  await page.goto(`/reports/${id}`);
  await expect(page.locator('[data-riwayat="CREATED"]')).toContainText('Rina Kusuma');
  await expect(page.getByText('OPEN', { exact: true }).first()).toBeVisible();
  // Departemen diambil dari sesi pelapor (Produksi), bukan dari `departmentId`
  // yang dikirim form. Dibaca lewat labelnya: "Produksi" juga muncul di <dd>
  // lain, jadi pencocokan teks saja tidak cukup tepat.
  await expect(page.locator('div:has(> dt:text-is("Department pelapor")) > dd')).toHaveText('Produksi');
});

test('aksi tulis di luar hak → 403', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  const { id } = await buatLaporan(page, { deskripsi: 'Uji 403 untuk pelapor yang bukan PIC', picDept: 'Maintenance' });
  // `report.cancel` tidak lagi di sini: sejak revisi tahap 2 no. 4 pelapor boleh
  // membatalkan laporan OPEN miliknya. Penolakannya (bukan pelapor, atau sudah
  // ON PROGRESS) diuji di revisi-tahap2.spec.ts.
  for (const [a, isi] of [
    ['report.start', {}], ['report.validate', {}], ['report.reject', { komentar: 'alasan yang cukup panjang' }],
    ['report.saveHandling', { rootCause: 'x' }], ['report.submit', {}], ['report.archive', {}],
  ] as const)
    expect((await aksi(page, a, { id, ...isi })).status(), a).toBe(403);
  // Di luar ruang lingkup: detail ditolak.
  await masuk(page, AKUN.LEADER_QC);
  await page.goto(`/reports/${id}`);
  await expect(page).toHaveURL(/tidak-berwenang/);
  // Pimpinan membaca semua, tanpa aksi.
  await masuk(page, AKUN.PIMPINAN);
  await page.goto(`/reports/${id}`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DPR-');
  await expect(page.getByRole('button', { name: /Mulai Tangani|Validasi Selesai|Aksi lainnya/ })).toHaveCount(0);
});

test('status: tunggu (wajib alasan) → lanjut → batal hanya dept pelapor', async ({ page }) => {
  await masuk(page, AKUN.LEADER);
  const { id } = await buatLaporan(page, { deskripsi: 'Uji WAITING dan pembatalan laporan', picDept: 'Maintenance' });
  await masuk(page, AKUN.LEADER_MTC);
  await mulaiTangani(page, id);
  await page.getByRole('button', { name: 'Tandai Menunggu' }).click();
  const d = page.getByRole('dialog', { name: 'Tandai menunggu?' });
  await expect(d.getByRole('button', { name: 'Tandai Menunggu' })).toBeDisabled();
  await d.getByLabel(/Menunggu apa/).fill('Part pengganti dari pemasok');
  await d.getByRole('button', { name: 'Tandai Menunggu' }).click();
  await expect(page.getByText('Menunggu: Part pengganti dari pemasok').first()).toBeVisible();
  await page.getByRole('button', { name: 'Lanjutkan Penanganan' }).filter({ visible: true }).click();
  await expect(page.locator('#rootCause')).toBeVisible();
  expect((await aksi(page, 'report.cancel', { id, alasan: 'bukan hak' })).status()).toBe(403);
  expect((await aksi(page, 'report.resume', { id })).status()).toBe(409);

  await masuk(page, AKUN.KADEPT);
  await page.goto(`/reports/${id}`);
  await page.getByRole('button', { name: 'Aksi lainnya' }).click();
  await page.getByRole('button', { name: 'Batalkan Laporan' }).click();
  // Revisi tahap 2 (4): judul "Batalkan laporan?" + nomor, tombol "Ya, batalkan laporan".
  const b = page.getByRole('dialog', { name: /Batalkan laporan\? ?DPR-/ });
  await b.getByLabel(/Alasan/).fill('Laporan ganda');
  await b.getByRole('button', { name: 'Ya, batalkan laporan' }).click();
  await expect(page.getByText('Laporan dibatalkan')).toBeVisible();
  await expect(page.locator('[data-riwayat="CANCELLED"]')).toContainText('Laporan ganda');
});

// (d) filter + halaman bertahan setelah buka detail lalu kembali.
test('(d) NAV-01: filter, halaman, dan posisi bertahan', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/reports');
  await page.getByRole('button', { name: /^Filter/ }).click();
  await page.getByRole('combobox', { name: 'Department' }).click();
  await page.getByRole('combobox', { name: 'Department' }).fill('QC Proses');
  await page.getByRole('option', { name: 'QC Proses' }).click();
  await page.getByRole('button', { name: 'OPEN', exact: true }).click();
  await page.getByRole('button', { name: /^Terapkan/ }).filter({ visible: true }).click();
  await expect(page).toHaveURL(/dept=qc-proses/);
  await expect(page).toHaveURL(/status=OPEN/);
  await page.getByRole('button', { name: 'Halaman 2' }).click();
  await expect(page.getByRole('button', { name: 'Halaman 2' })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('button', { name: 'Halaman 3' }).click();
  await expect(page).toHaveURL(/page=3/);
  await expect(page.getByRole('button', { name: 'Halaman 3' })).toHaveAttribute('aria-current', 'page');
  const url = page.url();
  const baris = page.locator('tr[data-baris]');
  const isi = await baris.evaluateAll((a) => a.map((x) => x.getAttribute('data-baris')));
  expect(isi.length).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1440, height: 500 });
  const target = baris.nth(isi.length - 1);
  await target.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => window.scrollY);
  expect(y).toBeGreaterThan(50);

  await target.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/reports\/r-.*from=/);
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText(/Problem Report.*QC Proses · .* 2026.*DPR-/s);
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page).toHaveURL(url);
  await expect(page.getByText('Status: OPEN')).toBeVisible();
  await expect(page.getByText('Department: QC Proses')).toBeVisible();
  expect(await baris.evaluateAll((a) => a.map((x) => x.getAttribute('data-baris')))).toEqual(isi);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(5);

  // Tombol back browser memberi hasil sama.
  await target.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('DPR-');
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(baris.first()).toBeVisible();
  expect(await baris.evaluateAll((a) => a.map((x) => x.getAttribute('data-baris')))).toEqual(isi);
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - y)).toBeLessThan(5);
});

test('NAV-02: klik KPI membuka panel di URL; kembali dari detail membuka panel lagi', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard?periode=bulan-ini');
  await page.locator('[data-kpi="OPEN"]').click();
  await expect(page).toHaveURL(/panel=status%3AOPEN/);
  await expect(page).toHaveURL(/periode=bulan-ini/);
  const panel = page.getByTestId('panel-laporan');
  await expect(panel).toBeVisible();
  const judul = await page.getByRole('dialog').getByRole('heading').first().innerText();
  const angka = await teksTenang(page.locator('[data-kpi="OPEN"] span.angka-rata'));
  expect(judul).toContain(`(${angka})`);
  await panel.locator('a[data-detail]').first().click();
  await expect(page).toHaveURL(/\/reports\/r-/);
  await page.getByRole('button', { name: 'Kembali' }).click();
  await expect(page).toHaveURL(/\/dashboard\?.*panel=status%3AOPEN/);
  await expect(page.getByTestId('panel-laporan')).toBeVisible();
  await page.getByRole('button', { name: 'Tutup' }).click();
  await expect(page).not.toHaveURL(/panel=/);
  await expect(page).toHaveURL(/\/dashboard\?periode=bulan-ini/);
  // Batang departemen.
  await page.getByRole('link', { name: /^QC Proses: \d+ laporan/ }).click();
  await expect(page).toHaveURL(/panel=dept%3Aqc-proses/);
  await expect(page.getByTestId('panel-laporan')).toBeVisible();
});

test('DASH-01: judul & filter departemen per role; DASH-04: satu kontrol tanggal', async ({ page }) => {
  for (const [nik, judul, kunci] of [
    [AKUN.KARYAWAN, 'Dashboard Saya', true],
    [AKUN.LEADER_QC, 'Dashboard Departemen QC Proses', true],
    [AKUN.KADEPT, 'Dashboard Departemen Produksi', true],
    [AKUN.PIMPINAN, 'Dashboard Seluruh Departemen', false],
    [AKUN.ADMIN, 'Dashboard Seluruh Departemen', false],
  ] as const) {
    await masuk(page, nik);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(judul);
    await expect(page.getByText(/^Department: /)).toHaveCount(kunci ? 1 : 0);
    expect(await page.getByRole('group', { name: 'Periode' }).count()).toBe(1);
    expect(await page.locator('input[type="date"]').count()).toBe(0);
    await page.getByRole('button', { name: /^Filter/ }).click();
    await expect(page.getByRole('combobox', { name: 'Department' })).toHaveCount(kunci ? 0 : 1);
  }
  // Parameter dept dari URL diabaikan untuk role terkunci (disaring server).
  await masuk(page, AKUN.LEADER_QC);
  await page.goto('/reports');
  const total = await page.locator('[aria-live="polite"]').first().innerText();
  await page.goto('/reports?dept=hrd');
  await expect(page.locator('[aria-live="polite"]').first()).toHaveText(total);
});

test('DPR-LIST-03: paginasi dan ukuran halaman', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/reports');
  await expect(page.locator('tr[data-baris]')).toHaveCount(20);
  await expect(page.getByText(/Menampilkan 1–20 dari/)).toBeVisible();
  await page.getByLabel('Per halaman').selectOption('50');
  await expect(page.locator('tr[data-baris]')).toHaveCount(50);
  await page.goto('/reports?page=9999');
  await expect(page.locator('tr[data-baris]').first()).toBeVisible();
  // Cari dengan debounce → URL dan hasil ikut.
  await page.goto('/reports?page=3');
  await page.getByRole('searchbox').fill('tidak-ada-yang-cocok');
  await expect(page).toHaveURL(/q=tidak-ada-yang-cocok/);
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('heading', { name: 'Tidak ada laporan yang cocok' })).toBeVisible();
  await page.getByRole('button', { name: 'Kosongkan pencarian' }).click();
  await expect(page.locator('tr[data-baris]')).toHaveCount(20);
});

test('MEDIA-02: video simulasi, progres, batas, jaringan putus', async ({ page, context }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const galeri = page.getByTestId('VIDEO_BEFORE-galeri');
  await expect(page.getByText('MP4/MOV/WebM · maks 100 MB · maks 60 detik')).toBeVisible();

  await galeri.setInputFiles({ name: 'dokumen.pdf', mimeType: 'application/pdf', buffer: Buffer.from('x') });
  await expect(page.getByText('Format video belum didukung')).toBeVisible();
  await page.getByRole('button', { name: 'Hapus dokumen.pdf' }).click();

  // Video asli 1,5 detik dari MediaRecorder.
  const b64 = await page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 160; c.height = 120;
    const g = c.getContext('2d')!;
    const r = new MediaRecorder(c.captureStream(25), { mimeType: 'video/webm' });
    const data: Blob[] = [];
    r.ondataavailable = (e) => data.push(e.data);
    r.start();
    for (let i = 0; i < 30; i++) { g.fillStyle = i % 2 ? 'red' : 'blue'; g.fillRect(0, 0, 160, 120); await new Promise((x) => setTimeout(x, 50)); }
    await new Promise((x) => { r.onstop = x; r.stop(); });
    const buf = new Uint8Array(await new Blob(data).arrayBuffer());
    let s = '';
    buf.forEach((x) => (s += String.fromCharCode(x)));
    return btoa(s);
  });
  await galeri.setInputFiles({ name: 'rekaman.webm', mimeType: 'video/webm', buffer: Buffer.from(b64, 'base64') });
  await expect(page.getByLabel('Selesai diunggah')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Lihat rekaman.webm' }).click();
  await expect(page.locator('dialog video')).toBeVisible();
  await expect.poll(() => page.locator('dialog video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1);
  await page.getByRole('button', { name: 'Tutup', exact: true }).click();
  await page.getByRole('button', { name: 'Hapus rekaman.webm' }).click();

  // 30 MB: progres, kolom lain tetap bisa diisi, simpan menunggu, lanjut setelah jaringan pulih.
  await galeri.setInputFiles({ name: 'besar.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(30 * 1024 * 1024) });
  await expect(page.getByRole('progressbar')).toBeVisible({ timeout: 15_000 });
  await context.setOffline(true);
  await expect(page.getByText(/Menunggu jaringan/)).toBeVisible();
  await page.getByLabel(/^Deskripsi/).fill('Kolom lain tetap bisa diisi');
  await expect(page.locator('#alasan-simpan').filter({ visible: true })).toContainText(/Menunggu video selesai diunggah \(\d+%\)/);
  await context.setOffline(false);
  await expect(page.getByLabel('Selesai diunggah')).toBeVisible({ timeout: 20_000 });

  await page.getByRole('button', { name: 'Hapus besar.mp4' }).click();
  await galeri.setInputFiles({ name: 'batal.mp4', mimeType: 'video/mp4', buffer: Buffer.alloc(40 * 1024 * 1024) });
  await page.getByRole('button', { name: 'Batal', exact: true }).click();
  await expect(page.getByText('batal.mp4')).toHaveCount(0);
});

test('MEDIA-01: maksimal 5 foto, bukan foto ditolak, hapus sebelum simpan', async ({ page }) => {
  await masuk(page, AKUN.KARYAWAN);
  await page.goto('/reports/new');
  const galeri = page.getByTestId('FOTO_BEFORE-galeri');
  await galeri.setInputFiles({ name: 'rusak.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('bukan foto') });
  await expect(page.getByText('bukan foto yang bisa dibaca')).toBeVisible();
  await page.getByRole('button', { name: 'Hapus rusak.jpg' }).click();
  await galeri.setInputFiles([1, 2, 3, 4, 5, 6].map((n) => foto(`f${n}.png`)));
  await expect(page.getByLabel('Selesai diunggah')).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Ambil Foto' })).toBeDisabled();
  await page.getByRole('button', { name: 'Hapus f1.png' }).click();
  await expect(page.getByRole('button', { name: 'Ambil Foto' })).toBeEnabled();
});
