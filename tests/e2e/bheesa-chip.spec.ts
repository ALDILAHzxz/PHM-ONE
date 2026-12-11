/**
 * Revisi narasumber 2026-12: "chatbot kadang tidak jelas, kadang tidak muncul
 * apa-apa, dan seperti ke-reload ulang".
 *
 * Yang dijaga (Tingkat 1 di PERBAIKAN_PHM-ONE.md):
 * - setiap chip sambutan adalah tombol `type="button"` yang mengirim lewat
 *   jalur yang sama dengan kolom ketik, dan gelembung pengguna memuat label chip;
 * - selama jawaban disiapkan, indikator memuat tampil dan semua chip mati;
 * - halaman tidak pernah dimuat ulang (penanda `window.__marker` bertahan);
 * - pertanyaan di luar lingkup dijawab jujur dengan saran, bukan "modul mana?";
 * - percakapan bertahan saat panel ditutup lalu dibuka, tanpa dobel;
 * - sesi habis (401) tidak memaksa pindah halaman.
 */
import { expect, test, type Page } from '@playwright/test';
import { AKUN, masuk } from './bantu';

const panel = (page: Page) => page.getByRole('dialog', { name: 'Bheesa, asisten data' });
const fab = (page: Page) => page.getByRole('button', { name: 'Buka Bheesa, asisten data' });
const jawabanTerakhir = (page: Page) => panel(page).locator('article').last();

async function pasangPenanda(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { __marker: string }).__marker = 'tetap';
  });
}
const penanda = (page: Page) => page.evaluate(() => (window as unknown as { __marker?: string }).__marker ?? null);

/** Menahan jawaban server sebentar, supaya keadaan "sedang menyiapkan" bisa diamati. */
async function tundaJawaban(page: Page, ms = 800) {
  await page.route('**/api/bheesa', async (route) => {
    await new Promise((r) => setTimeout(r, ms));
    await route.continue();
  });
}

test('setiap chip sambutan dijawab tanpa reload, dan chip mati selama proses', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await pasangPenanda(page);
  await tundaJawaban(page);
  await fab(page).click();

  const chip = panel(page).locator('button[data-chip]');
  const daftar = await chip.evaluateAll((bs) => bs.map((b) => ({ id: (b as HTMLElement).dataset.chip!, label: (b as HTMLElement).innerText.trim(), type: (b as HTMLButtonElement).type })));
  expect(daftar.length).toBeGreaterThanOrEqual(2);
  for (const c of daftar) expect(c.type, `chip ${c.id}`).toBe('button');

  for (const [i, c] of daftar.entries()) {
    if (i > 0) {
      await panel(page).getByRole('button', { name: 'Riwayat percakapan' }).click();
      await panel(page).getByRole('button', { name: /Percakapan baru/ }).click();
    }
    await panel(page).locator(`button[data-chip="${c.id}"]`).click();
    // Gelembung pengguna berisi label chip, bukan perintah mentah seperti "/bantuan".
    await expect(jawabanTerakhir(page).locator('p').first()).toHaveText(c.label);
    await expect(panel(page).getByText(/Memahami pertanyaan|Memeriksa izin|Membaca data|Menghitung|Menyusun jawaban/)).toBeVisible();
    const mati = await panel(page).locator('button[data-chip]').evaluateAll((bs) => bs.every((b) => (b as HTMLButtonElement).disabled));
    expect(mati, `chip masih bisa diklik saat menunggu (${c.id})`).toBe(true);
    await expect(jawabanTerakhir(page).getByText(/^Bheesa · /)).toBeVisible({ timeout: 20_000 });
    // Jawaban tidak pernah kosong.
    expect((await jawabanTerakhir(page).innerText()).length).toBeGreaterThan(c.label.length + 30);
  }

  // Chip lanjutan di dalam jawaban memakai jalur yang sama.
  const lanjut = jawabanTerakhir(page).locator('button[data-chip]').first();
  const label = (await lanjut.innerText()).trim();
  await lanjut.click();
  await expect(jawabanTerakhir(page).locator('p').first()).toHaveText(label);
  await expect(jawabanTerakhir(page).getByText(/^Bheesa · /)).toBeVisible({ timeout: 20_000 });

  expect(await penanda(page), 'halaman dimuat ulang').toBe('tetap');
});

test('di luar lingkup: jujur, dengan saran; percakapan bertahan saat panel ditutup', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await pasangPenanda(page);
  await fab(page).click();
  const kotak = page.getByLabel('Pertanyaan untuk Bheesa');

  // Kosong tidak terkirim.
  await kotak.fill('   ');
  await kotak.press('Enter');
  await expect(panel(page).locator('article')).toHaveCount(0);

  await kotak.fill('siapa presiden indonesia?');
  await kotak.press('Enter');
  await expect(jawabanTerakhir(page).getByText(/^Bheesa · /)).toBeVisible({ timeout: 20_000 });
  await expect(jawabanTerakhir(page).getByText('Maaf, saya belum bisa menjawab pertanyaan itu.')).toBeVisible();
  expect(await jawabanTerakhir(page).locator('button[data-chip]').count()).toBeGreaterThanOrEqual(2);
  // Bukan pertanyaan balik "modul mana?".
  await expect(jawabanTerakhir(page).getByText(/modul yang Anda maksud|bisa menunjuk beberapa modul/)).toHaveCount(0);

  await panel(page).getByRole('button', { name: 'Tutup Bheesa' }).click();
  await fab(page).click();
  await expect(panel(page).locator('article')).toHaveCount(1);
  expect(await penanda(page)).toBe('tetap');
});

test('sesi habis (401) tidak memaksa pindah halaman', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await pasangPenanda(page);
  await page.route('**/api/bheesa', (route) => route.fulfill({ status: 401, contentType: 'application/json', body: '{"ok":false}' }));
  await fab(page).click();
  await panel(page).locator('button[data-chip]').first().click();
  await expect(panel(page).getByRole('alert')).toContainText('Sesi Anda sudah berakhir');
  await expect(panel(page).getByRole('link', { name: 'Masuk ulang' })).toHaveAttribute('href', '/masuk?alasan=sesi');
  await expect(page).toHaveURL(/\/dashboard/);
  expect(await penanda(page)).toBe('tetap');
});
