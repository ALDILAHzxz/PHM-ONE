import fs from 'node:fs';
import { test } from '@playwright/test';
import { masuk, tanpaGulirHorizontal } from './bantu';

/**
 * Screenshot per fase: `SHOT=F1 npx playwright test layar`.
 * Daftar halaman dibaca dari tests/e2e/layar/<fase>.json.
 */
const fase = process.env.SHOT;
test.skip(!fase, 'set SHOT=<fase>');

interface Layar {
  nama: string;
  nik: string | null;
  url: string;
  penuh?: boolean;
  klik?: string[];
  tema?: 'gelap';
  teks?: 'besar';
  /** Digulir sejauh ini sebelum dipotret; untuk memeriksa header melayang. */
  gulir?: number;
}

const berkas = `tests/e2e/layar/${fase}.json`;
const daftar: Layar[] = fase && fs.existsSync(berkas) ? JSON.parse(fs.readFileSync(berkas, 'utf8')) : [];

for (const [label, viewport, hp] of [
  ['390x844', { width: 390, height: 844 }, true],
  ['1440x900', { width: 1440, height: 900 }, false],
] as const) {
  test.describe(label, () => {
    test.use({ viewport, hasTouch: hp, isMobile: hp });
    for (const l of daftar) {
      test(`${fase} ${l.nama}`, async ({ page }) => {
        await page.addInitScript(
          ([t, u]) => {
            localStorage.setItem('phm-tema', t);
            localStorage.setItem('phm-teks', u);
          },
          [l.tema ?? 'terang', l.teks ?? 'normal'],
        );
        if (l.nik) await masuk(page, l.nik);
        await page.goto(l.url);
        await page.waitForTimeout(500);
        for (const k of l.klik ?? []) {
          await page.locator(k).filter({ visible: true }).first().click();
          await page.waitForTimeout(700);
        }
        await tanpaGulirHorizontal(page);
        if (l.gulir) {
          await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), l.gulir);
          // Transisi header 200ms; ditunggu sampai selesai agar potretnya stabil.
          await page.waitForTimeout(600);
        }
        fs.mkdirSync(`screenshots/${fase}`, { recursive: true });
        await page.screenshot({ path: `screenshots/${fase}/${l.nama}-${label}.png`, fullPage: l.penuh ?? false });
      });
    }
  });
}
