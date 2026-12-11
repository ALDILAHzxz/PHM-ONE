/**
 * Penjaga hasil penyempurnaan tampilan (Fase 1–4).
 *
 * Potret layar memperlihatkan hasilnya, tapi tidak menolak kemunduran. Yang
 * diperiksa di sini adalah hal-hal yang mudah hilang tanpa sengaja: gradasi
 * header yang berubah jadi satu warna, header yang berhenti melayang, dua
 * kartu KPI yang kebetulan berwarna sama, label yang kembali huruf kecil,
 * logo yang tergencet, dan grafik yang berhenti beranimasi.
 */
import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

/** `rgb(a, b, c)` → [a, b, c]; dipakai untuk membandingkan titik gradasi. */
const rgb = (s: string): number[][] =>
  [...s.matchAll(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/g)].map((m) =>
    [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])],
  );

/**
 * Ada dua `<header>` di DOM — satu untuk desktop, satu untuk HP — dan yang
 * satunya selalu `display:none`. Mengambil `querySelector('header')` saja
 * membaca gaya header yang tersembunyi, yang gradasinya memang berbeda.
 */
const headerTampak = (page: Page) => page.locator('header').filter({ visible: true }).first();

/**
 * Hanya bagian `linear-gradient(...)` dari `background-image`. Sorotan putih
 * radialnya punya alfa 0,16 dan 0 — sah, tapi bukan yang diukur di sini.
 */
const linear = (s: string) => s.slice(s.lastIndexOf('linear-gradient('));

const gayaHeader = (page: Page) =>
  headerTampak(page).evaluate((el) => {
    const g = getComputedStyle(el);
    return {
      melayang: el.getAttribute('data-melayang'),
      kelas: el.className,
      position: g.position,
      top: g.top,
      zIndex: g.zIndex,
      backgroundImage: g.backgroundImage,
      backdropFilter: g.backdropFilter || (g as unknown as Record<string, string>).webkitBackdropFilter || 'none',
      boxShadow: g.boxShadow,
      tinggi: el.getBoundingClientRect().height,
      atas: el.getBoundingClientRect().top,
    };
  });

for (const tema of ['terang', 'gelap'] as const)
  test(`FASE 1 header: gradasi merah terlihat, sticky, dan berkaca saat digulir (${tema})`, async ({ page }) => {
    await page.addInitScript((t) => localStorage.setItem('phm-tema', t), tema);
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/dashboard');

    const atas = await gayaHeader(page);
    expect(atas.position).toBe('sticky');
    expect(atas.top).toBe('0px');
    expect(Number(atas.zIndex)).toBeGreaterThan(0);
    expect(atas.melayang).toBe('0');
    // Di puncak halaman header padat: tanpa blur.
    expect(atas.backdropFilter).toBe('none');

    // Gradasi: minimal tiga titik warna berbeda, dan ujung kiri jelas lebih
    // gelap daripada ujung kanan — itu yang membuat arahnya terlihat.
    const titik = rgb(linear(atas.backgroundImage));
    expect(titik.length).toBeGreaterThanOrEqual(3);
    const terang = (c: number[]) => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
    const beda = terang(titik[titik.length - 1]) - terang(titik[0]);
    // Header merah desktop: perbedaan kiri→kanan harus jelas terlihat mata.
    // Header navy HP memakai gradasi sidebar yang memang lebih kalem.
    const ambang = /grad-header/.test(atas.kelas) ? 40 : 15;
    expect(beda, `selisih terang kiri→kanan terlalu kecil: ${beda}`).toBeGreaterThan(ambang);

    // Digulir: gradasi yang SAMA tapi semitransparan, dengan blur dan bayangan.
    await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
    await page.waitForTimeout(600);
    const gulir = await gayaHeader(page);
    expect(gulir.melayang).toBe('1');
    expect(gulir.backdropFilter).toMatch(/blur/);
    expect(gulir.boxShadow).not.toBe('none');
    const alfa = rgb(linear(gulir.backgroundImage)).map((c) => c[3]).filter((a) => a < 1);
    expect(alfa.length, 'tidak ada titik warna semitransparan saat digulir').toBeGreaterThan(0);
    for (const a of alfa) expect(a, `alfa ${a} di bawah batas 0,8`).toBeGreaterThanOrEqual(0.8);
    // Tidak bergeser: header tetap menempel di tepi atas, tingginya sama.
    expect(gulir.atas).toBeCloseTo(0, 0);
    expect(gulir.tinggi).toBeCloseTo(atas.tinggi, 0);

    // Kembali padat di puncak.
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.waitForTimeout(600);
    expect((await gayaHeader(page)).melayang).toBe('0');
  });

test('FASE 1 teks header tetap terbaca di kedua keadaan', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  // Judulnya `<p>`, bukan `<h1>`: h1 halaman ada di PageHeader.
  const judul = headerTampak(page).locator('p').first();
  await expect(judul).toBeVisible();
  const warna = await judul.evaluate((el) => getComputedStyle(el).color);
  // Judul di atas gradasi merah: wajib terang.
  const c = rgb(warna)[0];
  expect(0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]).toBeGreaterThan(200);
  await page.evaluate(() => window.scrollTo({ top: 400, behavior: 'instant' }));
  await page.waitForTimeout(400);
  await expect(judul).toBeVisible();
  expect(await judul.evaluate((el) => getComputedStyle(el).color)).toBe(warna);
});

const warnaKpi = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[data-kpi]')].map((el) => {
      const badge = el.querySelector('.badge-ikon')!;
      const label = el.querySelector('span.uppercase, span[class*="uppercase"]');
      return {
        label: el.getAttribute('data-kpi') ?? '',
        grad: getComputedStyle(badge).backgroundImage,
        aksen: getComputedStyle(el).getPropertyValue('--aksen').trim(),
        transform: label ? getComputedStyle(label).textTransform : '',
        spacing: label ? getComputedStyle(label).letterSpacing : '',
      };
    }),
  );

for (const jalan of ['/dashboard', '/mpr', '/analysis'])
  test(`FASE 2 kartu KPI di ${jalan}: satu warna per makna, label kapital`, async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto(jalan);
    await page.waitForTimeout(600);
    const kartu = await warnaKpi(page);
    expect(kartu.length).toBeGreaterThan(2);

    for (const k of kartu) {
      expect(k.aksen, `kartu "${k.label}" tanpa warna aksen`).not.toBe('');
      expect(k.grad, `kartu "${k.label}" badge tanpa gradasi`).toMatch(/gradient/);
      expect(k.transform, `label "${k.label}" tidak kapital`).toBe('uppercase');
      expect(k.spacing, `label "${k.label}" tanpa letter-spacing`).not.toBe('normal');
    }

    // Tiap kartu punya warna sendiri: tidak ada dua makna berbagi warna.
    const aksen = kartu.map((k) => k.aksen);
    expect(new Set(aksen).size, `warna berulang di ${jalan}: ${aksen.join(', ')}`).toBe(aksen.length);
  });

test('FASE 3 logo: berkas asli, tidak tergencet, dan ada di sidebar + login', async ({ page }) => {
  await page.goto('/masuk');
  // Revisi narasumber Des 2026: logo kartu = SVG asli berwarna; pola latar =
  // SVG asli putih, dekoratif, tipis, tidak bisa diklik.
  const kartu = page.locator('main img[src*="logo-phm"]').first();
  await expect(kartu).toBeVisible();
  await expect(kartu).toHaveAttribute('src', '/brand/logo-phm.svg');
  // Putaran kedua: pola teratur lewat <pattern> SVG (satu ukuran, tanpa rotasi).
  const pola = page.locator('[aria-hidden="true"] svg[data-pola-logo]');
  await expect(pola).toHaveCount(1);
  const isi = await pola.evaluate((el) => ({
    opacity: Number(getComputedStyle(el).opacity),
    href: [...el.querySelectorAll('pattern image')].map((i) => i.getAttribute('href')),
    ukuran: [...el.querySelectorAll('pattern image')].map((i) => `${i.getAttribute('width')}x${i.getAttribute('height')}`),
    rotasi: [...el.querySelectorAll('pattern, pattern image')].some((n) => n.hasAttribute('transform') || n.hasAttribute('patternTransform')),
  }));
  expect(isi.opacity).toBeGreaterThanOrEqual(0.05);
  expect(isi.opacity).toBeLessThanOrEqual(0.08);
  expect(isi.href.length).toBeGreaterThanOrEqual(2);
  expect(new Set(isi.href)).toEqual(new Set(['/brand/logo-phm-white.svg']));
  expect(new Set(isi.ukuran).size, 'semua logo pola harus berukuran sama').toBe(1);
  expect(isi.rotasi, 'pola tidak boleh diputar').toBe(false);
  expect(await page.locator('img[src*="logo-phm-white.png"], .cap-logo').count(), 'aset logo lama masih dipakai').toBe(0);
  const ukuran = await kartu.evaluate((el: HTMLImageElement) => ({
    alam: el.naturalWidth / el.naturalHeight,
    tampil: el.clientWidth / el.clientHeight,
    fit: getComputedStyle(el).objectFit,
    lengkap: el.complete && el.naturalWidth > 0,
  }));
  expect(ukuran.lengkap, 'berkas logo gagal dimuat').toBe(true);
  expect(ukuran.fit).toBe('contain');
  // `contain` menjaga rasio; kotak penampungnya boleh beda, gambarnya tidak.
  expect(Math.abs(ukuran.alam - ukuran.tampil) / ukuran.alam).toBeLessThan(0.5);

  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  const sidebar = page.locator('aside img[src*="logo-phm"]').first();
  await expect(sidebar).toBeVisible();

  // Di atas sidebar biru tua logonya duduk di atas tile putih; tanpa itu
  // huruf "HM" birunya nyaris tidak terlihat.
  const latar = await sidebar.evaluate((el) => {
    for (let n = el.parentElement, i = 0; n && i < 4; n = n.parentElement, i += 1) {
      const w = getComputedStyle(n).backgroundColor;
      if (w !== 'rgba(0, 0, 0, 0)' && w !== 'transparent') return w;
    }
    return '';
  });
  expect(rgb(latar)[0]?.slice(0, 3).every((v) => v > 240), `tile logo tidak putih: ${latar || '(tanpa latar)'}`).toBe(true);
});

// Satu-satunya blok yang menyalakan gerak: konfigurasi memakai `reduce` sebagai
// bawaan supaya tes lain membaca angka yang sudah final.
test.describe('dengan gerak menyala', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('FASE 4 grafik dan angka beranimasi saat masuk pandangan', async ({ page }) => {
    await masuk(page, AKUN.PIMPINAN);
    await page.goto('/dashboard');

    // Grafik dibuka lewat tirai (ChartShell): sebelum terlihat fasenya
    // `tunggu`, sesudah digulir masuk pandangan menjadi `selesai` dan gaya
    // animasinya dicabut. Grafik paling bawah dipakai supaya "sebelum" pasti
    // belum terlihat.
    const grafik = page.locator('[data-grafik]').last();
    await expect(grafik).toHaveAttribute('data-grafik', 'tunggu');
    await grafik.scrollIntoViewIfNeeded();
    await expect(grafik).toHaveAttribute('data-grafik', 'selesai', { timeout: 5_000 });

    // Donat: irisan berupa bidang terisi, bukan garis putus-putus.
    const cincin = page.locator('svg[data-cincin]').first();
    await cincin.scrollIntoViewIfNeeded();
    await expect.poll(() => cincin.evaluate((el) => getComputedStyle(el).maskImage), { timeout: 5_000 }).toBe('none');
    expect(await cincin.locator('path').count()).toBeGreaterThan(0);

    // Garis tren: tirai kiri→kanan, lalu dicabut. Garisnya tidak pernah memakai dasharray.
    await page.goto('/analysis');
    const garis = page.locator('figure polyline').first();
    await garis.scrollIntoViewIfNeeded();
    const tirai = page.locator('[data-tirai-garis]').first();
    await expect.poll(() => tirai.evaluate((el) => getComputedStyle(el).clipPath), { timeout: 5_000 }).toBe('none');
    expect(await garis.evaluate((el) => getComputedStyle(el).strokeDasharray)).toBe('none');

    // Angka KPI berakhir di nilai sebenarnya, bukan tertinggal di 0.
    await page.goto('/dashboard');
    const angka = page.locator('[data-kpi]').first().locator('.angka-rata');
    await angka.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await angka.innerText()).trim(), { timeout: 5_000 }).not.toBe('0');
  });
});

test('FASE 4 prefers-reduced-motion: isi langsung tampil tanpa gerak', async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/dashboard');
  // Tanpa menunggu animasi: kartu dan angkanya sudah terlihat penuh.
  const kartu = page.locator('[data-kpi]').first();
  await expect(kartu).toBeVisible();
  expect(await kartu.evaluate((el) => getComputedStyle(el.closest('[style]') ?? el).opacity)).toBe('1');
  await ctx.close();
});
