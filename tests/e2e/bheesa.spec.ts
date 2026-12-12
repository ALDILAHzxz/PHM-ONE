/**
 * Bheesa dari sisi pengguna. Yang diperiksa di sini adalah hal-hal yang tidak
 * bisa dibuktikan unit test: tombol apungnya benar-benar ada di setiap halaman,
 * tidak menutupi menu bawah di ponsel, panelnya bisa ditutup dengan papan ketik,
 * dan jawabannya benar-benar membawa periode serta sumbernya ke layar.
 *
 * Satu uji lain memastikan tidak ada satu pun permintaan jaringan ke situs
 * Jarwo eksternal selama memakai Bheesa.
 */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { AKUN, aturTampilan, masuk, tanpaGulirHorizontal } from './bantu';

const fab = (page: Page) => page.getByRole('button', { name: 'Buka Bheesa, asisten data' });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Bheesa, asisten data' });
const kotak = (page: Page) => page.getByLabel('Pertanyaan untuk Bheesa');
/** Tombol kirim; namanya sama dengan tombol di dashboard, jadi selalu dilingkupi. */
const kirim = (dalam: Locator | Page) => dalam.getByRole('button', { name: 'Tanya Bheesa' });

/**
 * Tanya lalu tunggu jawabannya muncul. Penandanya adalah baris "Bheesa · jam",
 * yang ada pada **setiap** jawaban — termasuk klarifikasi dan "belum tersedia",
 * yang tidak punya blok sumber.
 */
async function bertanya(page: Page, teks: string, dalam: Locator | Page = panel(page)) {
  await kotak(page).fill(teks);
  await kotak(page).press('Enter');
  await expect(dalam.getByText(/^Bheesa · /).last()).toBeVisible({ timeout: 20_000 });
}

test.describe('tombol apung', () => {
  test('tampil di seluruh halaman operasional dan tetap di tempat saat digulir', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await expect(fab(page)).toBeVisible();
    const awal = await fab(page).boundingBox();

    for (const rute of ['/mpr', '/reports', '/purchasing/po', '/analysis']) {
      await page.goto(rute);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(fab(page)).toBeVisible();
      // Posisinya tidak boleh bergeser antar halaman.
      expect(await fab(page).boundingBox()).toEqual(awal);
    }

    await page.goto('/reports');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await fab(page).boundingBox()).toEqual(awal);
  });

  test('tidak ada di halaman masuk dan di halaman penuh Bheesa', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/masuk');
    await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeVisible();
    await expect(fab(page)).toHaveCount(0);

    await masuk(page, AKUN.ADMIN);
    await page.goto('/bheesa');
    await expect(page.getByRole('heading', { level: 1, name: 'Bheesa' })).toBeVisible();
    await expect(fab(page)).toHaveCount(0);
  });

  test('di ponsel tidak menutupi menu bawah dan tidak keluar layar', async ({ page }) => {
    await masuk(page, AKUN.KADEPT);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dashboard');
    await expect(fab(page)).toBeVisible();

    const b = (await fab(page).boundingBox())!;
    const nav = (await page.getByRole('navigation', { name: 'Menu bawah' }).boundingBox())!;
    // Irisan kotak pembatas harus nol.
    expect(b.y + b.height).toBeLessThanOrEqual(nav.y + 1);
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    await tanpaGulirHorizontal(page);
  });
});

test.describe('panel', () => {
  test('dibuka dari tombol, ditutup dengan Esc, dan fokus kembali ke tombol', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await expect(panel(page)).toBeVisible();
    await expect(page.getByText('Asisten data · hanya membaca')).toBeVisible();
    // Mode demo harus terbaca di panel.
    await expect(panel(page).getByText('DEMO')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);
    await expect(fab(page)).toBeFocused();
  });

  test('Ctrl+J membuka dan menutup', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await page.keyboard.press('Control+j');
    await expect(panel(page)).toBeVisible();
    await page.keyboard.press('Control+j');
    await expect(panel(page)).toHaveCount(0);
  });

  // BHS-01: tombol "Tanya Bheesa" di header dashboard dihapus. Tombol apung
  // sudah ada di setiap halaman, jadi dua pintu untuk hal yang sama hanya
  // memakan ruang header.
  test('dashboard tidak lagi punya tombol Tanya Bheesa; tombol apung tetap bekerja', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await expect(page.getByRole('main').getByRole('button', { name: 'Tanya Bheesa' })).toHaveCount(0);
    await fab(page).click();
    await expect(panel(page)).toBeVisible();
  });

  /**
   * BHS-03: wajah Bheesa adalah SVG sebaris dan diukur dalam rem, jadi ia ikut
   * membesar bersama mode teks Besar dan mewarisi warna temanya. Uji ini yang
   * menjaga keduanya bila lambangnya nanti diganti gambar dari pemohon.
   */
  test('wajah Bheesa proporsional di tombol apung, header panel, dan mode Besar/gelap', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    const kotakDari = async (el: Locator) => (await el.boundingBox())!;

    const tombol = await kotakDari(fab(page));
    const wajah = await kotakDari(fab(page).locator('[data-avatar-bheesa]'));
    expect(Math.abs(wajah.width - wajah.height)).toBeLessThan(1);
    // Muat di dalam tombolnya dengan sisa ruang, dan bukan titik kecil.
    expect(wajah.width).toBeLessThan(tombol.width - 8);
    expect(wajah.width).toBeGreaterThan(tombol.width / 3);

    await fab(page).click();
    await expect(panel(page)).toBeVisible();
    const diHeader = await kotakDari(panel(page).locator('[data-avatar-bheesa]').first());
    expect(Math.abs(diHeader.width - diHeader.height)).toBeLessThan(1);
    expect(diHeader.width).toBeGreaterThan(16);
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveCount(0);

    // Mode Besar menaikkan ukuran akar; wajahnya harus ikut, bukan tetap.
    await aturTampilan(page, { teks: 'besar', tema: 'gelap' });
    await page.goto('/dashboard');
    await expect(fab(page)).toBeVisible();
    expect(await page.evaluate(() => [document.documentElement.dataset.teks, document.documentElement.classList.contains('dark')])).toEqual(['besar', true]);
    const besar = await kotakDari(fab(page).locator('[data-avatar-bheesa]'));
    expect(besar.width).toBeGreaterThan(wajah.width);
    expect(besar.width).toBeLessThan((await kotakDari(fab(page))).width - 8);

    // Halaman penuh tetap memakai wajah yang sama, juga dalam mode gelap.
    await page.goto('/bheesa');
    await expect(page.getByRole('heading', { level: 1, name: 'Bheesa' })).toBeVisible();
    const diHalaman = page.locator('[data-avatar-bheesa]').first();
    await expect(diHalaman).toBeVisible();
    const kotakHalaman = await kotakDari(diHalaman);
    expect(Math.abs(kotakHalaman.width - kotakHalaman.height)).toBeLessThan(1);
  });

  test('tetap terbuka saat pindah halaman', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await expect(panel(page)).toBeVisible();
    await page.getByRole('navigation', { name: 'Menu utama' }).getByRole('link', { name: 'Problem Report' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(panel(page)).toBeVisible();
  });
});

test.describe('composer', () => {
  test('tombol kirim mati saat kosong dan Shift+Enter tidak mengirim', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await expect(kirim(panel(page))).toBeDisabled();

    await kotak(page).fill('   ');
    await expect(kirim(panel(page))).toBeDisabled();

    await kotak(page).fill('baris satu');
    await kotak(page).press('Shift+Enter');
    await expect(kotak(page)).toHaveValue(/baris satu\n/);
    await expect(kirim(panel(page))).toBeEnabled();
  });

  test('menu perintah muncul, bisa dinavigasi papan ketik, dan menjalankan perintahnya', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await kotak(page).fill('/');
    await expect(panel(page).getByRole('option').first()).toBeVisible();
    expect(await panel(page).getByRole('option').count()).toBeGreaterThan(3);

    await kotak(page).press('ArrowDown');
    await expect(panel(page).getByRole('option').nth(1)).toHaveAttribute('aria-selected', 'true');
    await kotak(page).press('Escape');
    await expect(panel(page).getByRole('option')).toHaveCount(0);

    await bertanya(page, '/bantuan');
    await expect(panel(page).getByText(/Saya hanya membaca dan merangkum/)).toBeVisible();
  });
});

test.describe('jawaban', () => {
  test('jawaban berangka membawa periode, sumber dan definisi metrik', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await bertanya(page, 'Ringkas problem bulan ini');

    await expect(panel(page).getByText('Periode:').first()).toBeVisible();
    await expect(panel(page).getByText('proto.dpr')).toBeVisible();
    await expect(panel(page).getByText(/Diambil .* WIB/)).toBeVisible();
    await expect(panel(page).getByText('Total DPR')).toBeVisible();
    // Overdue wajib dinyatakan sebagai dimensi terpisah, bukan status.
    await expect(panel(page).getByText('Dimensi terpisah, bukan status')).toBeVisible();

    await panel(page).getByRole('button', { name: 'Definisi metrik' }).first().click();
    await expect(panel(page).getByText(/Banyaknya laporan dalam ruang lingkup/)).toBeVisible();
    await expect(panel(page).getByText(/Dimensi TERPISAH dari status/)).toBeVisible();
  });

  test('kartu KPI menautkan ke daftar DPR dengan filter yang sama', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await bertanya(page, 'Ringkas problem bulan ini');
    await panel(page).getByRole('link', { name: /^Menunggu validasi/ }).click();
    await expect(page).toHaveURL(/status=PENDING_VALIDATION/);
    await expect(page).toHaveURL(/periode=rentang/);
  });

  test('"karyawan terbaik" menanyakan ukurannya alih-alih menebak', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await bertanya(page, 'siapa karyawan terbaik bulan ini');
    await expect(panel(page).getByText(/bisa diukur beberapa cara/)).toBeVisible();
    await expect(panel(page).getByText(/bukan penilaian HR/)).toBeVisible();
    await expect(panel(page).getByText('Total DPR')).toHaveCount(0);
  });

  test('penjualan dijawab belum tersedia tanpa angka', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await bertanya(page, 'ringkas penjualan bulan ini');
    await expect(panel(page).getByText(/Data penjualan belum tersedia/)).toBeVisible();
    await expect(panel(page).getByText(/Yang tersedia untuk Anda/)).toBeVisible();
  });

  test('Karyawan ditolak pada domain yang bukan haknya', async ({ page }) => {
    await masuk(page, AKUN.KARYAWAN);
    await fab(page).click();
    await bertanya(page, 'Purchase Order per status bulan ini');
    await expect(panel(page).getByText(/tidak memiliki akses ke data Purchase Order/)).toBeVisible();
  });

  test('tidak ada permintaan ke situs Jarwo eksternal', async ({ page }) => {
    const luar: string[] = [];
    await page.route('**/*', (route) => {
      const u = route.request().url();
      if (/netlify\.app|phmlaporanharian\.tech/.test(u)) luar.push(u);
      return route.continue();
    });
    await masuk(page, AKUN.ADMIN);
    await fab(page).click();
    await bertanya(page, 'Laporan Jarwo yang belum dipetakan');
    await expect(panel(page).getByText('proto.jarwo_inbox')).toBeVisible();
    expect(luar).toEqual([]);
  });
});

test.describe('halaman penuh', () => {
  test('tiga kolom, riwayat tersimpan, dan bisa dihapus', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await page.goto('/bheesa');
    await expect(page.getByText('Belum ada percakapan.')).toBeVisible();
    await expect(page.getByText(/Belum ada jawaban/)).toBeVisible();

    await bertanya(page, 'Ringkas problem bulan ini', page.getByRole('main'));

    // Panel konteks mengikuti jawaban terakhir.
    await expect(page.getByRole('complementary', { name: 'Konteks jawaban' }).getByText('proto.dpr')).toBeVisible();
    // Riwayat tab ini menyimpan pertanyaannya.
    const riwayat = page.getByRole('complementary', { name: 'Riwayat percakapan' });
    await expect(riwayat.getByRole('button', { name: /Ringkas problem bulan ini/ })).toBeVisible();

    await page.getByRole('button', { name: 'Hapus riwayat tab ini' }).click();
    await expect(page.getByText('Belum ada percakapan.')).toBeVisible();
    await tanpaGulirHorizontal(page);
  });

  /**
   * REV-F2 mengganti tautan ke `/bheesa` dengan lapisan layar penuh di tempat,
   * didahului splash. Yang penting: panelnya tertutup, lapisannya benar-benar
   * terbuka, dan menutupnya mengembalikan halaman semula apa adanya — bukan
   * meninggalkan `overflow: hidden` pada body.
   */
  test('tombol Perbesar membuka lapisan layar penuh dan menutupnya memulihkan halaman', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await page.goto('/dashboard');
    await fab(page).click();
    await panel(page).getByRole('button', { name: 'Perbesar Bheesa ke layar penuh' }).click();
    await expect(panel(page)).toHaveCount(0);

    const keluar = page.getByRole('button', { name: 'Kembali ke PHM-ONE' });
    await expect(keluar).toBeVisible({ timeout: 15_000 });
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden');

    await keluar.click();
    await expect(keluar).toHaveCount(0);
    // Keluarnya melewati splash dulu, jadi kuncinya baru dilepas sesudah splash
    // itu selesai — dibaca dengan poll, bukan sekali tepat setelah klik.
    await expect.poll(() => page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(fab(page)).toBeVisible();
  });

  test.describe('dengan gerak menyala', () => {
    // Splash hanya tampil bila gerak tidak dikurangi; bawaan suite `reduce`
    // membuatnya selesai seketika, jadi blok ini menyalakan geraknya sendiri.
    test.use({ reducedMotion: 'no-preference' });

    test('menu Bheesa di laci HP membuka splash lalu layar penuh, sama seperti desktop', async ({ page }) => {
      // Dulu entri ini <Link> biasa ke /bheesa, jadi di HP Bheesa terbuka tanpa
      // splash sedangkan di desktop lewat splash. Pintu masuk berbeda tidak
      // boleh memberi perjalanan yang berbeda.
      await page.setViewportSize({ width: 390, height: 844 });
      await masuk(page, AKUN.ADMIN);
      await page.goto('/dashboard');

      await page.getByRole('button', { name: 'Menu' }).click();
      await page.getByRole('dialog', { name: 'Menu' }).getByRole('button', { name: 'Bheesa' }).click();

      // Teks pembaca layarnya yang dicocokkan: elemen status memuat judul
      // terlihat dan keterangan sr-only sekaligus, jadi "Bheesa" saja ambigu.
      await expect(page.getByRole('status').filter({ hasText: 'Memuat asisten Bheesa' })).toBeVisible();
      const kembali = page.getByRole('button', { name: 'Kembali ke PHM-ONE' });
      await expect(kembali).toBeVisible({ timeout: 15_000 });
      // Lapisan penuh, bukan pindah halaman: URL tetap di dashboard.
      await expect(page).toHaveURL(/\/dashboard/);

      await kembali.click();
      await expect(page.getByRole('status').filter({ hasText: 'Anda sedang keluar dari Bheesa' })).toBeVisible();
      await expect(kembali).toHaveCount(0, { timeout: 15_000 });
    });

    test('keluar dari layar penuh melewati splash "Anda sedang keluar dari Bheesa"', async ({ page }) => {
      await masuk(page, AKUN.ADMIN);
      await page.goto('/dashboard');
      await fab(page).click();
      await panel(page).getByRole('button', { name: 'Perbesar Bheesa ke layar penuh' }).click();

      const kembali = page.getByRole('button', { name: 'Kembali ke PHM-ONE' });
      await expect(kembali).toBeVisible({ timeout: 15_000 });

      await kembali.click();
      const splash = page.getByRole('status').filter({ hasText: 'Anda sedang keluar dari Bheesa' });
      await expect(splash).toBeVisible();
      // Splashnya pergi sendiri dan halaman di belakangnya kembali utuh.
      await expect(splash).toHaveCount(0, { timeout: 15_000 });
      await expect(fab(page)).toBeVisible();
      expect(await page.evaluate(() => document.body.style.overflow)).not.toBe('hidden');
    });
  });

  test('lapisan penuh tidak dibuka di atas halaman /bheesa', async ({ page }) => {
    // Dua salinan asisten yang sama bertumpuk, dan lapisan `fixed` itu menelan
    // setiap klik chip di halaman bawahnya. Ini bug yang pernah terjadi.
    await masuk(page, AKUN.ADMIN);
    await page.goto('/bheesa');
    await expect(page.getByRole('heading', { level: 1, name: 'Bheesa' })).toBeVisible();
    await page.evaluate(() => window.dispatchEvent(new CustomEvent('phm:bheesa-penuh')));
    await page.waitForTimeout(1500);
    await expect(page.getByRole('button', { name: 'Kembali ke PHM-ONE' })).toHaveCount(0);
    // Chip di halaman tetap bisa diklik dan menghasilkan jawaban.
    await page.getByRole('main').getByRole('button').filter({ hasText: /\?$/ }).first().click();
    await expect(page.getByRole('main').getByText(/^Bheesa ·/).first()).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('kegagalan jawaban', () => {
  test('galat menampilkan pesan ramah dan tombol Coba lagi yang berhasil', async ({ page }) => {
    await masuk(page, AKUN.ADMIN);
    await page.goto('/bheesa');

    // Satu kegagalan server, lalu dibiarkan normal: itulah yang membedakan
    // tombol "Coba lagi" yang bekerja dari tombol yang hanya ada.
    let gagalSekali = true;
    await page.route('**/api/bheesa', async (route) => {
      if (!gagalSekali) return route.fallback();
      gagalSekali = false;
      await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ ok: false, error: 'Bheesa sedang sibuk. Coba lagi sebentar.' }) });
    });

    const utama = page.getByRole('main');
    await kotak(page).fill('Ringkas problem bulan ini');
    await kirim(utama).click();

    // Dilingkupi `main`: Next menaruh route announcer-nya sendiri dengan role alert.
    const peringatan = utama.getByRole('alert');
    await expect(peringatan).toContainText('Coba lagi sebentar');
    // Pesannya menjelaskan keadaan, bukan menampilkan galat mentah.
    await expect(peringatan).not.toContainText(/Error|undefined|\[object/);

    await peringatan.getByRole('button', { name: 'Coba lagi' }).click();
    await expect(utama.getByText(/^Bheesa ·/).first()).toBeVisible();
    await expect(utama.getByRole('alert')).toHaveCount(0);
  });
});
