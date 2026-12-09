/**
 * Hidrasi bersih: tidak ada galat konsol, juga saat ekstensi browser ikut
 * menyentuh DOM.
 *
 * Berkas ini ada karena indikator Dev Tools Next.js pernah menunjukkan
 * "1 Issue" — "A tree hydrated but some attributes of the server rendered HTML
 * didn't match the client properties". Penyebabnya ekstensi pengisi formulir
 * yang menambahkan `fdprocessedid` ke `<button>`/`<input>` sesudah HTML sampai
 * tapi sebelum bundel React jalan, bukan kode aplikasinya. Uji di bawah yang
 * membedakan keduanya: kalau suatu saat halaman benar-benar punya galat
 * hidrasi sendiri, uji pertama yang gagal, bukan tebak-tebakan soal ekstensi.
 */
import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

const HALAMAN = ['/dashboard', '/mpr', '/reports', '/analysis', '/bheesa', '/purchasing/po', '/admin/audit', '/bantuan'];

/**
 * Meniru ekstensi pengisi formulir: menandai tiap kontrol formulir dengan
 * `fdprocessedid` segera setelah muncul di DOM, jadi sebelum React hidrasi.
 */
const EKSTENSI_PALSU = () => {
  let n = 0;
  const sapu = () =>
    document.querySelectorAll('button, input, select, textarea').forEach((el) => {
      if (!el.hasAttribute('fdprocessedid')) el.setAttribute('fdprocessedid', `x${(n += 1)}`);
    });
  // `document.documentElement` belum ada saat skrip ini jalan; `document` ada.
  new MutationObserver(sapu).observe(document, { childList: true, subtree: true });
  sapu();
};

/** Mengumpulkan galat konsol dan galat tak tertangkap; 404 aset tidak dihitung. */
function pantau(page: Page): string[] {
  const galat: string[] = [];
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    if (/Failed to load resource|net::ERR_ABORTED/.test(m.text())) return;
    galat.push(`konsol ${m.type()}: ${m.text().slice(0, 400)}`);
  });
  page.on('pageerror', (e) => galat.push(`pageerror: ${e.message.slice(0, 400)}`));
  return galat;
}

test('halaman utama hidrasi tanpa galat konsol', async ({ page }) => {
  const galat = pantau(page);
  for (const nik of [AKUN.PIMPINAN, AKUN.ADMIN, AKUN.KARYAWAN]) {
    await masuk(page, nik);
    for (const jalan of HALAMAN) {
      await page.goto(jalan, { waitUntil: 'domcontentloaded' });
      // Halaman yang ditolak role ini dilewati: penolakannya diuji di tempat lain.
      if (/tidak-berwenang/.test(page.url())) continue;
      await expect(page.locator('h1')).toBeVisible();
      expect(galat, `${nik} ${jalan}\n${galat.join('\n')}`).toEqual([]);
    }
  }
});

test('atribut ekstensi pengisi formulir tidak memunculkan galat hidrasi', async ({ page }) => {
  const galat = pantau(page);
  await masuk(page, AKUN.PIMPINAN);
  await page.addInitScript(EKSTENSI_PALSU);
  for (const jalan of ['/masuk', '/dashboard', '/reports/new']) {
    await page.goto(jalan, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(500);
    expect(galat, `${jalan}\n${galat.join('\n')}`).toEqual([]);
  }
});

test('pembersih atribut ekstensi tidak ikut ke build produksi', async ({ page }) => {
  // Skrip pembersihnya hanya untuk development; di produksi React tidak
  // membandingkan atribut, jadi memuatnya di sana murni beban tanpa guna.
  // Hanya berlaku bila servernya `next start` milik konfigurasi ini. Dijalankan
  // terhadap dev server (konfigurasi tanpa `webServer`) uji ini tidak bermakna:
  // di sana skrip itu memang harus ada.
  test.skip(!test.info().config.webServer, 'bukan build produksi');
  const html = await (await page.request.get('/masuk')).text();
  expect(html).not.toContain('fdprocessedid');
});
