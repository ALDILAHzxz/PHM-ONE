import { expect, test, type Page } from '@playwright/test';
import { submittedLabel, tanggalWib } from '../../src/lib/date/days';
import { fmtTanggal } from '../../src/lib/format';
import { targetDariPriority } from '../../src/lib/report/status';
import type { Priority } from '../../src/lib/types';
import { buatLaporan, foto, pilihCombo } from './alur';
import { aksi, AKUN, masuk } from './bantu';

/**
 * Revisi fitur tahap 2. Jam BROWSER dikunci ke 13 Des 2026 (aturan uji).
 * Data demo dibangkitkan relatif terhadap tanggal server, jadi tes membaca
 * nomor/tanggal dari halaman, bukan menebak nomor DPR tertentu.
 */
const SEKARANG = new Date('2026-12-13T10:00:00+07:00');

async function kunciJam(page: Page) {
  await page.clock.setFixedTime(SEKARANG);
}

test.describe('Revisi 1a — "umur" diganti "Disubmit"', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('kartu di Dashboard, Problem Report, Arsip, dan My Problem memakai label Disubmit', async ({ page }) => {
    await kunciJam(page);
    await masuk(page, AKUN.KARYAWAN);
    for (const url of ['/dashboard', '/reports', '/reports?arsip=1', '/my-problem']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      const main = page.locator('main');
      await expect(main).not.toContainText(/umur \d/i);
      const label = main.locator('[data-kartu] time[data-umur]');
      const n = await label.count();
      expect(n, `kartu dengan label di ${url}`).toBeGreaterThan(0);
      for (let i = 0; i < n; i += 1) {
        const t = label.nth(i);
        const iso = (await t.getAttribute('datetime'))!;
        await expect(t, `${url} kartu ${i}`).toHaveText(submittedLabel(iso, SEKARANG));
        await expect(t).toHaveAttribute('title', /^Disubmit \d+ \w+ 2026, \d{2}\.\d{2} WIB$/);
      }
    }
  });

  test('laporan COMPLETED tetap menampilkan hari sejak disubmit', async ({ page }) => {
    await kunciJam(page);
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/my-problem?status=COMPLETED');
    const kartu = page.locator('[data-kartu]').first();
    await expect(kartu).toContainText('COMPLETED');
    await expect(kartu.locator('time[data-umur]')).toHaveText(/^Disubmit (hari ini|kemarin|\d+ hari yang lalu)$/);
  });
});

test.describe('Revisi 1b — bar bawah mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  const warna = (page: Page) =>
    page.getByRole('navigation', { name: 'Menu bawah' }).evaluate((n) => {
      const aktif = n.querySelector('a[aria-current="page"]') as HTMLElement;
      const pasif = [...n.querySelectorAll('a:not([aria-current])')].find((a) => !a.querySelector('.size-14')) as HTMLElement;
      const garis = aktif.querySelector('span[aria-hidden].absolute') as HTMLElement;
      const pil = aktif.querySelector('span.rounded-pil') as HTMLElement;
      return {
        bg: getComputedStyle(n).backgroundColor,
        tinggi: Math.round(n.getBoundingClientRect().height),
        aktif: getComputedStyle(aktif).color,
        pasif: getComputedStyle(pasif).color,
        garis: getComputedStyle(garis).backgroundColor,
        tebalGaris: getComputedStyle(garis).height,
        pil: getComputedStyle(pil).backgroundColor,
      };
    });

  test('terang: navy, aktif putih dengan garis dan pil putih', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.evaluate(() => { localStorage.setItem('phm-tema', 'terang'); });
    await page.reload();
    const w = await warna(page);
    expect(w).toMatchObject({
      bg: 'rgb(44, 44, 99)', aktif: 'rgb(255, 255, 255)', pasif: 'rgb(201, 205, 235)',
      garis: 'rgb(255, 255, 255)', tebalGaris: '3px', pil: 'rgba(255, 255, 255, 0.12)', tinggi: 65,
    });
  });

  test('gelap: charcoal netral (bukan navy), indikator merah terang', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.evaluate(() => { localStorage.setItem('phm-tema', 'gelap'); });
    await page.reload();
    const w = await warna(page);
    expect(w).toMatchObject({
      bg: 'rgb(26, 29, 39)', aktif: 'rgb(255, 255, 255)', pasif: 'rgb(170, 176, 196)',
      garis: 'rgb(255, 77, 88)', tebalGaris: '3px', tinggi: 65,
    });
  });
});

test.describe('Revisi 4 — "Batalkan laporan" oleh pelapor', () => {
  /** Laporan pertama milik akun ini dengan status tertentu, dari tab "Dibuat Saya". */
  async function laporanSaya(page: Page, status: string) {
    await page.goto(`/my-problem?status=${status}`);
    const tautan = page.locator('a[data-detail]').filter({ visible: true }).first();
    await expect(tautan).toBeVisible();
    const href = (await tautan.getAttribute('href'))!;
    return href.split('/')[2].split('?')[0];
  }

  test('pelapor membatalkan laporan OPEN: dialog, banner, riwayat, toast, daftar ikut berubah', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    const id = await laporanSaya(page, 'OPEN');
    await page.goto(`/reports/${id}`);
    const nomor = (await page.getByRole('heading', { level: 1 }).innerText()).trim();

    const pemicu = page.getByRole('button', { name: 'Batalkan laporan' });
    await expect(pemicu).toBeVisible();
    await pemicu.click();
    const d = page.getByRole('dialog', { name: new RegExp(`Batalkan laporan\\? ?${nomor}`) });
    const alasan = d.getByLabel(/Alasan pembatalan/);
    const ya = d.getByRole('button', { name: 'Ya, batalkan laporan' });
    await expect(alasan).toBeFocused();
    await expect(ya).toBeDisabled();
    await expect(d.getByRole('button', { name: 'Kembali' })).toBeVisible();

    // Esc menutup dan fokus kembali ke pemicu.
    await page.keyboard.press('Escape');
    await expect(d).toBeHidden();
    await expect(pemicu).toBeFocused();

    await pemicu.click();
    await alasan.fill('    ');
    await expect(ya).toBeDisabled();
    await alasan.fill('  Laporan ganda, sudah ada DPR lain  ');
    await expect(ya).toBeEnabled();
    await ya.click();

    await expect(page.getByText('Laporan dibatalkan')).toBeVisible();
    await expect(page.getByText('Dibatalkan. Laporan ganda, sudah ada DPR lain')).toBeVisible();
    const riwayat = page.locator('[data-riwayat="CANCELLED"]');
    await expect(riwayat).toContainText('Laporan ganda, sudah ada DPR lain');
    await expect(riwayat).toContainText('Karyawan');
    await expect(page.getByRole('button', { name: 'Batalkan laporan' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Ubah Laporan' })).toHaveCount(0);

    // Daftar & dashboard membaca data terbaru tanpa muat ulang manual.
    await page.goto('/my-problem?status=CANCELLED');
    await expect(page.locator(`[data-kartu="${nomor}"], [data-baris="${nomor}"]`).first()).toBeVisible();
  });

  test('server menolak: bukan pelapor, dan laporan sendiri yang sudah ON PROGRESS', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    const milikSendiriJalan = await laporanSaya(page, 'ON_PROGRESS');
    const milikSendiriOpen = await laporanSaya(page, 'OPEN');
    const r1 = await aksi(page, 'report.cancel', { id: milikSendiriJalan, alasan: 'tidak boleh lagi' });
    expect(r1.status()).toBe(403);
    await page.goto(`/reports/${milikSendiriJalan}`);
    await expect(page.getByRole('button', { name: 'Batalkan laporan' })).toHaveCount(0);

    // PIC (bukan pembuat) tidak boleh membatalkan laporan OPEN milik orang lain.
    await masuk(page, AKUN.PIMPINAN);
    const r2 = await aksi(page, 'report.cancel', { id: milikSendiriOpen, alasan: 'bukan hak saya' });
    expect(r2.status()).toBe(403);

    // Alasan kosong ditolak server dengan aturan yang sama seperti dialog.
    await masuk(page, AKUN.KARYAWAN);
    const r3 = await aksi(page, 'report.cancel', { id: milikSendiriOpen, alasan: '  a ' });
    expect(r3.status()).toBe(422);
  });
});

test.describe('Revisi 5 — CANCELLED tidak pernah "Lewat target"', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('kartu CANCELLED tanpa "Lewat target"; Target terdekat menaruh COMPLETED/CANCELLED di bawah', async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/reports?status=CANCELLED&size=50');
    const kartu = page.locator('[data-kartu]');
    expect(await kartu.count()).toBeGreaterThan(0);
    await expect(page.locator('main')).not.toContainText('Lewat target');

    // Seluruh daftar dengan urutan "Target terdekat": begitu kelompok selesai mulai, tidak ada lagi yang belum selesai.
    // WAITING (±30 laporan) + selesai, 50 per halaman: batas kedua kelompok ada di halaman pertama.
    await page.goto('/reports?urut=target&size=50&status=WAITING,COMPLETED,CANCELLED');
    const status = await page.locator('[data-kartu]').evaluateAll((els) =>
      els.map((e) => (/COMPLETED|CANCELLED/.test(e.textContent ?? '') ? 'tutup' : 'buka')),
    );
    expect(status.length).toBeGreaterThan(0);
    const pertamaTutup = status.indexOf('tutup');
    expect(pertamaTutup, `kedua kelompok harus ada: ${status.join(',')}`).toBeGreaterThan(0);
    expect(status.slice(pertamaTutup)).not.toContain('buka');
  });
});

test.describe('Revisi 3 — tren & KPI Dashboard mengikuti periode', () => {
  const KASUS: [string, string, RegExp][] = [
    ['hari-ini', '?periode=hari-ini', /^Tren hari ini$/],
    ['7-hari', '?periode=7-hari', /^Tren 7 hari$/],
    ['bulan-ini', '?periode=bulan-ini', /^Tren \w+ \d{4}$/],
    ['bulan-lalu', '?periode=bulan-lalu', /^Tren \w+ \d{4}$/],
    ['rentang', '?periode=rentang&dari=2026-12-01&sampai=2026-12-10', /^Tren 1 Des – 10 Des 2026$/],
  ];

  for (const [nama, query, judul] of KASUS)
    test(`jumlah titik grafik = jumlah laporan ditemukan (${nama})`, async ({ page }) => {
      await masuk(page, AKUN.PIMPINAN);
      await page.goto(`/dashboard${query}`);
      const teks = await page.locator('main').innerText();
      const ditemukan = Number(teks.match(/([\d.]+) laporan ditemukan/)![1].replace(/\./g, ''));
      if (ditemukan === 0) return; // Dashboard menampilkan keadaan kosong, tanpa grafik.

      await expect(page.getByRole('heading', { name: judul })).toBeVisible();
      const grafik = page.getByRole('figure', { name: /: laporan masuk per hari$/ });
      const angka = await grafik.locator('table td').allTextContents();
      const jumlah = angka.reduce((n, t) => n + Number(t), 0);
      expect(jumlah, `${nama}: ${angka.length} titik`).toBe(ditemukan);

      // KPI Hari ini / Bulan ini memberi tahu bahwa angkanya ikut periode.
      await expect(page.locator('[data-kpi="Hari ini"]')).toContainText('Mengikuti periode terpilih');
      await expect(page.locator('[data-kpi="Bulan ini"]')).toContainText('Mengikuti periode terpilih');
    });

  test('Semua tetap "Tren 30 hari" dengan 30 titik dan KPI tanpa catatan', async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Tren 30 hari' })).toBeVisible();
    await expect(page.getByRole('figure', { name: 'Tren laporan masuk 30 hari terakhir' }).locator('table td')).toHaveCount(30);
    await expect(page.locator('[data-kpi="Hari ini"]')).toContainText('laporan masuk');
  });

  test('titik grafik tetap membuka daftar hari itu', async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/dashboard?periode=bulan-lalu');
    const titik = page.getByRole('figure', { name: /laporan masuk per hari/ }).getByRole('link').first();
    const nama = (await titik.getAttribute('aria-label'))!;
    await titik.click();
    await expect(page).toHaveURL(/panel=hari%3A\d{4}-\d{2}-\d{2}|panel=hari:\d{4}-\d{2}-\d{2}/);
    expect(nama).toMatch(/: \d+ laporan\. Buka daftar\.$/);
  });
});

test.describe('Revisi 10 — rentang tanggal terbalik', () => {
  for (const url of ['/dashboard', '/reports'])
    test(`${url}: Dari > Sampai menampilkan galat dan tidak menerapkan filter`, async ({ page }) => {
      await masuk(page, AKUN.PIMPINAN);
      await page.goto(url);
      await page.getByRole('button', { name: 'Pilih rentang' }).click();
      const dari = page.getByLabel('Dari', { exact: true });
      const sampai = page.getByLabel('Sampai', { exact: true });

      await sampai.fill('2026-12-05');
      await expect(page).toHaveURL(/sampai=2026-12-05/);
      const sebelum = await page.locator('main').innerText().then((t) => t.match(/([\d.]+) laporan ditemukan/)![1]);

      await dari.fill('2026-12-10');
      const galat = page.getByRole('alert').filter({ hasText: 'Tanggal awal harus sebelum tanggal akhir' });
      await expect(galat).toBeVisible();
      await expect(galat.locator('svg')).toHaveCount(1); // ikon + teks, bukan warna saja
      await expect(dari).toHaveAttribute('aria-invalid', 'true');
      await expect(dari).toHaveAttribute('aria-describedby', (await galat.getAttribute('id'))!);
      await page.waitForTimeout(800);
      expect(page.url()).not.toContain('dari=2026-12-10');
      await expect(page.locator('main')).toContainText(`${sebelum} laporan ditemukan`);
      await expect(dari).toHaveValue('2026-12-10'); // tidak ditukar otomatis
      await expect(sampai).toHaveValue('2026-12-05');

      // Dari = Sampai sah.
      await dari.fill('2026-12-05');
      await expect(galat).toBeHidden();
      await expect(page).toHaveURL(/dari=2026-12-05/);
      await expect(dari).not.toHaveAttribute('aria-invalid', 'true');
    });

  test('URL dengan rentang terbalik tidak menyaring daftar', async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/reports');
    const semua = await page.locator('main').innerText().then((t) => t.match(/([\d.]+) laporan ditemukan/)![1]);
    await page.goto('/reports?periode=rentang&dari=2026-12-10&sampai=2026-12-05');
    await expect(page.locator('main')).toContainText(`${semua} laporan ditemukan`);
    await expect(page.getByRole('alert').filter({ hasText: 'Tanggal awal harus sebelum tanggal akhir' })).toBeVisible();
  });
});

test.describe('Revisi 7 — kartu "tugas aktif" dan filter My Problem', () => {
  for (const akun of [AKUN.KARYAWAN, AKUN.LEADER])
    test(`angka kartu = daftar terfilter, chip bisa dihapus (${akun})`, async ({ page }) => {
      await masuk(page, akun);
      const kartu = page.locator('section[aria-label="Tugas Anda"]');
      const teks = (await kartu.locator('p').innerText()).trim();
      const m = teks.match(/^(\d+) tugas aktif untuk Anda \(OPEN \+ ON PROGRESS\)$/);
      expect(m, teks).not.toBeNull();
      const n = m![1];

      await kartu.getByRole('link', { name: 'Buka My Problem' }).click();
      await expect(page).toHaveURL(/\/my-problem\?tab=ditugaskan&status=OPEN(,|%2C)ON_PROGRESS$/);
      const tab = page.getByRole('link', { name: /^Ditugaskan ke Saya/ });
      await expect(tab).toHaveAttribute('aria-current', 'page');
      await expect(page.locator('main')).toContainText(`${n} laporan ditemukan`);

      const chip = page.getByRole('button', { name: 'Hapus filter Tugas aktif: OPEN + ON PROGRESS' });
      await expect(chip).toBeVisible();
      await expect(page.getByRole('button', { name: /^Hapus filter Status:/ })).toHaveCount(0);
      const semua = (await tab.innerText()).match(/\((\d+)\)/)![1];
      await chip.click();
      await expect(page).not.toHaveURL(/status=/);
      await expect(page.locator('main')).toContainText(`${semua} laporan ditemukan`);
    });
});

test.describe('Revisi 6 — target manual tidak tertimpa priority', () => {
  const hari = () => tanggalWib(Date.now());
  const otomatis = (p: Priority, dari = hari()) => targetDariPriority(dari, p);
  const tambah = (n: number) => tanggalWib(Date.now() + n * 86_400_000);

  test('baru: tanpa ubah manual target ikut priority; setelah diubah muncul pertanyaan Ya/Tidak', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/reports/new');
    const target = page.locator('#dueDate');
    const tanya = page.getByTestId('tawar-target');
    await expect(tanya).toHaveAttribute('role', 'status');

    await page.getByRole('button', { name: 'HIGH', exact: true }).click();
    await expect(target).toHaveValue(otomatis('HIGH'));
    await page.getByRole('button', { name: 'MEDIUM', exact: true }).click();
    await expect(target).toHaveValue(otomatis('MEDIUM'));
    await expect(tanya).toBeEmpty();

    const manual = tambah(20);
    await target.fill(manual);
    await page.getByRole('button', { name: 'LOW', exact: true }).click();
    await expect(target).toHaveValue(manual);
    await expect(tanya).toContainText(`Sesuaikan target ke ${fmtTanggal(otomatis('LOW'))}?`);

    // Tidak (keyboard): target tetap, pertanyaan muncul lagi pada penggantian berikutnya.
    await tanya.getByRole('button', { name: 'Tidak' }).focus();
    await page.keyboard.press('Enter');
    await expect(tanya).toBeEmpty();
    await expect(target).toHaveValue(manual);
    await page.getByRole('button', { name: 'HIGH', exact: true }).click();
    await expect(target).toHaveValue(manual);
    await expect(tanya).toContainText(`Sesuaikan target ke ${fmtTanggal(otomatis('HIGH'))}?`);

    // Ya (keyboard): isi hasil hitung baru dan lepas penanda manual.
    await tanya.getByRole('button', { name: 'Ya' }).focus();
    await page.keyboard.press('Space');
    await expect(target).toHaveValue(otomatis('HIGH'));
    await expect(tanya).toBeEmpty();
    await page.getByRole('button', { name: 'CRITICAL', exact: true }).click();
    await expect(target).toHaveValue(otomatis('CRITICAL'));
    await expect(tanya).toBeEmpty();
  });

  test('ubah: target tersimpan yang berbeda dari hitungan otomatis dianggap manual; perubahan masuk Riwayat', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    // `buatLaporan` mengisi target +7 hari sendiri (MEDIUM otomatis = 5 hari kerja).
    const { id } = await buatLaporan(page, { deskripsi: 'Uji revisi 6: target manual dipertahankan', picDept: 'Maintenance' });
    await page.goto(`/reports/${id}/edit`);
    const target = page.locator('#dueDate');
    const lama = await target.inputValue();
    const tanggal = await page.locator('#tanggal').inputValue();
    expect(lama).not.toBe(otomatis('MEDIUM', tanggal));
    await expect(page.locator('#f-priority')).toContainText('Target selesai sudah diubah sendiri');

    await page.getByRole('button', { name: 'HIGH', exact: true }).click();
    await expect(target).toHaveValue(lama);
    const tanya = page.getByTestId('tawar-target');
    await expect(tanya).toContainText(`Sesuaikan target ke ${fmtTanggal(otomatis('HIGH', tanggal))}?`);
    await tanya.getByRole('button', { name: 'Ya' }).click();
    await expect(target).toHaveValue(otomatis('HIGH', tanggal));

    await page.getByRole('button', { name: 'Simpan Perubahan' }).filter({ visible: true }).click();
    await expect(page).toHaveURL(new RegExp(`/reports/${id}`));
    await expect(page.locator('main')).toContainText(`Target selesai: ${lama} → ${otomatis('HIGH', tanggal)}`);
  });
});

test.describe('Revisi 8 — peringatan deskripsi asal-asalan', () => {
  test('kuning, non-blokir, muncul/hilang saat mengetik', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/reports/new');
    const kolom = page.getByLabel(/^Deskripsi/);
    const status = page.getByTestId('peringatan-deskripsi');
    await expect(status).toHaveAttribute('role', 'status');
    const pesan = 'Deskripsi kurang jelas. Contoh: Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00.';

    await kolom.fill('bkfjbsdfhosuefksjnfuer');
    await expect(status).toHaveText(pesan);
    await expect(status.locator('svg')).toBeVisible();
    await expect(kolom).toHaveAttribute('aria-describedby', /description-peringatan/);
    // Non-blokir: alasan tombol Simpan tidak menyebut Deskripsi.
    await expect(page.locator('#alasan-simpan').filter({ visible: true })).not.toContainText('Deskripsi');

    await kolom.fill('Part PHM-1126-0082 ditolak QC');
    await expect(status).toBeEmpty();
    await expect(kolom).not.toHaveAttribute('aria-describedby', /description-peringatan/);
    await kolom.fill('aaaaaaaaaa');
    await expect(status).toHaveText(pesan);
    await kolom.fill('PHM-1126-0082');
    await expect(status).toBeEmpty();
  });
});

test.describe('Revisi 9 — ringkasan "Periksa & Simpan" ikut cek aturan', () => {
  const ringkasJam = (ms: number) => new Date(ms + 7 * 3600_000).toISOString().slice(11, 16);
  /** Menit WIB sejak tengah malam; tes jam dilewati menjelang tengah malam. */
  const menitWib = () => { const [h, m] = ringkasJam(Date.now()).split(':').map(Number); return h * 60 + m; };

  test('jam 23.30 hari ini: ringkasan menandai dan Jam merah; Simpan tetap memberi pesan lama', async ({ page }) => {
    test.skip(menitWib() >= 23 * 60 + 20, 'terlalu dekat tengah malam');
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/reports/new');
    const ringkasan = page.getByTestId('aturan-simpan');
    await expect(ringkasan).toHaveAttribute('role', 'status');
    await pilihCombo(page, 'machineId', 'Press 110T-01');
    await pilihCombo(page, 'categoryId', 'Machine');
    await page.getByLabel(/^Deskripsi/).fill('Uji revisi 9: jam kejadian belum lewat');
    await page.getByRole('button', { name: 'MEDIUM', exact: true }).click();
    await pilihCombo(page, 'picDepartmentIds', 'Maintenance');
    await expect(page.getByText('Semua kolom wajib sudah lengkap.')).toBeVisible();

    await page.locator('#jam').fill('23:30');
    await expect(ringkasan).toContainText('Jam kejadian belum lewat');
    await expect(page.locator('#jam')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#f-jam')).toContainText('Jam kejadian belum lewat.');
    await expect(page.getByText('Semua kolom wajib sudah lengkap.')).toHaveCount(0);

    // Pemeriksaan saat Simpan tidak berubah: tombol aktif, server menolak dengan pesan lama.
    await page.getByRole('button', { name: 'Simpan Problem Report' }).filter({ visible: true }).click();
    await expect(page.getByText('Waktu kejadian tidak boleh di masa depan.').first()).toBeVisible();
    await expect(page).toHaveURL(/\/reports\/new/);

    await page.locator('#jam').fill('00:00');
    await expect(ringkasan).toBeEmpty();
    await expect(page.locator('#jam')).not.toHaveAttribute('aria-invalid', 'true');
  });

  test('dinilai ulang berkala: jam yang semula belum lewat menjadi sah tanpa disentuh', async ({ page }) => {
    test.skip(menitWib() >= 23 * 60 + 45, 'terlalu dekat tengah malam');
    await page.clock.install();
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/reports/new');
    const ringkasan = page.getByTestId('aturan-simpan');
    const nanti = ringkasJam(await page.evaluate(() => Date.now()) + 7 * 60_000);
    await page.locator('#jam').fill(nanti);
    await expect(ringkasan).toContainText('Jam kejadian belum lewat');
    await page.clock.fastForward('04:00');
    await expect(ringkasan).toBeEmpty();
  });

  test('CRITICAL tanpa foto: muncul di ringkasan, hilang setelah foto ditambah atau priority diganti', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await page.goto('/reports/new');
    const ringkasan = page.getByTestId('aturan-simpan');
    await page.getByRole('button', { name: 'CRITICAL', exact: true }).click();
    await expect(ringkasan).toContainText('CRITICAL wajib minimal 1 Foto Before');
    await expect(page.getByText('Semua kolom wajib sudah lengkap.')).toHaveCount(0);
    // Pesan lama di bawah tombol Simpan tetap ada.
    await expect(page.locator('#alasan-simpan').filter({ visible: true })).toContainText('Foto Before');

    await page.getByRole('button', { name: 'HIGH', exact: true }).click();
    await expect(ringkasan).toBeEmpty();
    await page.getByRole('button', { name: 'CRITICAL', exact: true }).click();
    await expect(ringkasan).toContainText('CRITICAL wajib minimal 1 Foto Before');
    await page.getByTestId('FOTO_BEFORE-galeri').setInputFiles(foto());
    await expect(page.getByLabel('Selesai diunggah')).toBeVisible();
    await expect(ringkasan).toBeEmpty();
  });
});
