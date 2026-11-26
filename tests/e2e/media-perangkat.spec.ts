import { devices, expect, test } from '@playwright/test';
import { AKUN, masuk, tanpaGulirHorizontal } from './bantu';

/**
 * MEDIA-04 (emulasi): video 30 detik → unggah → putar ulang.
 * Kamera HP asli tidak bisa diemulasi; berkas 30 detik dibuat dengan MediaRecorder.
 */
async function rekam30Detik(page: import('@playwright/test').Page): Promise<string> {
  return page.evaluate(async () => {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 240;
    const g = c.getContext('2d')!;
    const r = new MediaRecorder(c.captureStream(15), { mimeType: 'video/webm', videoBitsPerSecond: 300_000 });
    const data: Blob[] = [];
    r.ondataavailable = (e) => data.push(e.data);
    r.start(1000);
    const akhir = performance.now() + 30_500;
    for (let i = 0; performance.now() < akhir; i++) {
      g.fillStyle = `hsl(${i % 360} 70% 50%)`;
      g.fillRect(0, 0, 320, 240);
      await new Promise((x) => setTimeout(x, 66));
    }
    await new Promise((x) => {
      r.onstop = x;
      r.stop();
    });
    const buf = new Uint8Array(await new Blob(data).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode(...buf.subarray(i, i + 8192));
    return btoa(s);
  });
}

for (const [nama, perangkat] of [['Chrome Android (Pixel 7)', devices['Pixel 7']], ['iPhone 14 (viewport & sentuh, mesin Chromium)', devices['iPhone 14']]] as const) {
  test.describe(nama, () => {
    const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = perangkat;
    test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch });

    test('rekam 30 detik → unggah → putar ulang', async ({ page }) => {
      test.setTimeout(120_000);
      await masuk(page, AKUN.KARYAWAN);
      await page.goto('/reports/new');
      const kamera = page.getByTestId('VIDEO_BEFORE-kamera');
      await expect(kamera).toHaveAttribute('accept', 'video/*');
      await expect(kamera).toHaveAttribute('capture', 'environment');
      await expect(page.getByTestId('FOTO_BEFORE-kamera')).toHaveAttribute('capture', 'environment');
      const b64 = await rekam30Detik(page);
      await kamera.setInputFiles({ name: 'rekaman.webm', mimeType: 'video/webm', buffer: Buffer.from(b64, 'base64') });
      await expect(page.getByLabel('Selesai diunggah')).toBeVisible({ timeout: 30_000 });
      await expect(page.getByText(/· (30|31) detik/)).toBeVisible();
      await page.getByRole('button', { name: 'Lihat rekaman.webm' }).tap();
      const v = page.locator('dialog video');
      await expect.poll(() => v.evaluate((x: HTMLVideoElement) => x.currentTime), { timeout: 15_000 }).toBeGreaterThan(0.5);
      await tanpaGulirHorizontal(page);
    });
  });
}
