import { expect, type APIResponse, type Locator, type Page } from '@playwright/test';

export const AKUN = {
  KARYAWAN: 'PHM-KRY-001',
  LEADER: 'PHM-LDR-001',
  KADEPT: 'PHM-KDP-001',
  LEADER_QC: 'PHM-LDR-002',
  KADEPT_QC: 'PHM-KDP-002',
  LEADER_PUR: 'PHM-LDR-003',
  KADEPT_ENG: 'PHM-KDP-003',
  PIMPINAN: 'PHM-PMP-001',
  ADMIN: 'PHM-ADM-001',
  LEADER_MTC: 'PHM-LDR-004',
} as const;

/** Masuk lewat form sungguhan; tur login pertama dilewati. */
export async function masuk(page: Page, nik: string, { biarkanTur = false } = {}) {
  await page.context().clearCookies();
  await page.goto('/masuk');
  await page.getByLabel('NIK', { exact: true }).fill(nik);
  await page.getByLabel('Kata sandi', { exact: true }).fill('demo1234');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  if (!biarkanTur) await lewatiTur(page);
}

export async function lewatiTur(page: Page) {
  const r = await aksi(page, 'tur.selesai');
  expect(r.ok()).toBe(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

/** Panggil aksi tulis memakai sesi halaman, seperti lewat devtools. */
export function aksi(page: Page, nama: string, isi: unknown = {}): Promise<APIResponse> {
  return page.request.post(`/api/aksi/${nama}`, { data: isi as Record<string, unknown> });
}

/** Tidak ada gulir horizontal halaman. */
export async function tanpaGulirHorizontal(page: Page) {
  const lebih = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(lebih, `gulir horizontal di ${page.url()}`).toBeLessThanOrEqual(0);
}

/**
 * Teks sebuah elemen setelah berhenti berubah.
 *
 * Angka KPI hitung-naik dari 0 ke nilai sebenarnya (REV-G1), jadi membacanya
 * segera sesudah halaman tampil memberi nilai tengah animasi — bukan angka
 * yang dilihat pengguna. Dibaca berulang sampai dua pembacaan sama.
 */
export async function teksTenang(l: Locator, maks = 25): Promise<string> {
  let lalu = '';
  for (let i = 0; i < maks; i += 1) {
    const kini = (await l.innerText()).trim();
    if (kini === lalu) return kini;
    lalu = kini;
    await l.page().waitForTimeout(120);
  }
  return lalu;
}

/**
 * Mengatur ukuran teks dan tema lewat UI sesungguhnya.
 *
 * Revisi tampilan REV-A6/A8 memindahkan keduanya: tema jadi satu tombol ikon
 * di header, ukuran teks masuk ke drawer profil. Menu "Tampilan & sandi" yang
 * dulu memuat keduanya sudah tidak ada.
 */
export async function aturTampilan(page: Page, { teks, tema }: { teks?: 'normal' | 'besar'; tema?: 'terang' | 'gelap' } = {}) {
  if (teks) {
    await page.getByRole('button', { name: /^Profil / }).click();
    const drawer = page.getByRole('dialog', { name: 'Profil dan pengaturan' });
    await drawer.getByRole('button', { name: teks === 'besar' ? 'Besar' : 'Normal' }).click();
    await drawer.getByRole('button', { name: 'Tutup profil' }).click();
    await expect(drawer).toBeHidden();
  }
  if (tema) {
    const gelap = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    if (gelap !== (tema === 'gelap'))
      await page.getByRole('button', { name: tema === 'gelap' ? 'Ubah ke mode gelap' : 'Ubah ke mode terang' }).click();
  }
}
