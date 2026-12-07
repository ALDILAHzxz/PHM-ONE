import { expect, test } from '@playwright/test';
import { AKUN, masuk, tanpaGulirHorizontal } from './bantu';

/**
 * SRC-01: bilah cari & filter dipakai di hampir semua daftar, jadi perilakunya
 * diuji sekali di sini — bukan diulang di setiap halaman.
 */

test('SRC-01: kata cari masuk URL, Enter langsung, kosongkan tetap memegang fokus', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/reports');
  const cari = page.getByRole('searchbox');

  // Enter tidak menunggu debounce 300 ms.
  await cari.fill('press');
  await cari.press('Enter');
  await expect(page).toHaveURL(/q=press/);

  // Tombol kosongkan membersihkan URL dan fokus tetap di kolom cari.
  await page.getByRole('button', { name: 'Kosongkan pencarian' }).click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(cari).toBeFocused();
  await expect(cari).toHaveValue('');

  // Escape di kolom cari juga membersihkan.
  await cari.fill('dies');
  await expect(page).toHaveURL(/q=dies/);
  await cari.press('Escape');
  await expect(page).not.toHaveURL(/q=/);
  await expect(cari).toHaveValue('');

  // Hanya kata cari yang aktif: "Reset semua" tetap terjangkau.
  await cari.fill('press');
  await expect(page).toHaveURL(/q=press/);
  await page.getByRole('button', { name: 'Reset semua' }).click();
  await expect(page).not.toHaveURL(/q=/);
  await expect(cari).toHaveValue('');
});

test('SRC-01: chip filter aktif bisa dihapus satu-satu dan sekaligus', async ({ page }) => {
  await masuk(page, AKUN.ADMIN);
  await page.goto('/reports?q=press&status=OPEN,ON_PROGRESS&priority=HIGH');
  for (const t of ['Status: OPEN', 'Status: ON PROGRESS', 'Priority: HIGH']) await expect(page.getByText(t, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Filter \(3\)$/ })).toBeVisible();

  // Satu chip dihapus: sisanya tetap, kata cari tetap.
  await page.getByRole('button', { name: 'Hapus filter Priority: HIGH' }).click();
  await expect(page).not.toHaveURL(/priority=/);
  await expect(page).toHaveURL(/status=OPEN%2CON_PROGRESS/);
  await expect(page).toHaveURL(/q=press/);
  await expect(page.getByRole('button', { name: /^Filter \(2\)$/ })).toBeVisible();

  // Reset semua membuang filter, periode, dan kata cari sekaligus.
  await page.getByRole('button', { name: 'Reset semua' }).click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.getByRole('searchbox')).toHaveValue('');
});

test('SRC-01: popover filter tutup dengan Escape dan klik di luar; pilihan ganda tetap tersimpan', async ({ page }) => {
  await masuk(page, AKUN.PIMPINAN);
  await page.goto('/reports');
  const tombol = page.getByRole('button', { name: /^Filter/ });
  const panel = page.getByRole('group', { name: 'Filter' });

  await tombol.click();
  await expect(panel).toBeVisible();
  await expect(tombol).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(tombol).toHaveAttribute('aria-expanded', 'false');

  await tombol.click();
  await expect(panel).toBeVisible();
  // Dua status sekaligus: filter multi-pilihan.
  await panel.getByRole('button', { name: 'OPEN', exact: true }).click();
  await panel.getByRole('button', { name: 'ON PROGRESS', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'OPEN', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/status=OPEN%2CON_PROGRESS/);

  // Klik di luar popover menutupnya tanpa membatalkan pilihan.
  await page.getByRole('heading', { level: 1 }).click();
  await expect(panel).toBeHidden();
  await expect(page).toHaveURL(/status=OPEN%2CON_PROGRESS/);
  await expect(page.getByText('Status: OPEN', { exact: true })).toBeVisible();
});

test('SRC-01: di layar HP filter memakai dialog, dan tanpa gulir horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await masuk(page, AKUN.ADMIN);
  await page.goto('/reports?q=press');
  await tanpaGulirHorizontal(page);

  await page.getByRole('button', { name: /^Filter/ }).click();
  const dialog = page.getByRole('dialog', { name: 'Filter' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'HIGH', exact: true }).click();
  await expect(page).toHaveURL(/priority=HIGH/);
  await dialog.getByRole('button', { name: /^Terapkan/ }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText('Priority: HIGH', { exact: true })).toBeVisible();
  await tanpaGulirHorizontal(page);

  await page.getByRole('button', { name: /^Filter/ }).click();
  await dialog.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page).toHaveURL(/\/reports$/);
});
