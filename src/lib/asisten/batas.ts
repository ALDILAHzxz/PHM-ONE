import 'server-only';
/**
 * Pembatas laju per pengguna. **Dalam memori satu instance.**
 *
 * Di Vercel, tiap instance punya hitungannya sendiri, jadi batas efektifnya
 * adalah `n × jumlah instance`. Itu cukup untuk menahan klik berulang dan loop
 * di klien — yang memang masalah nyata di fase ini — tetapi bukan kuota lintas
 * instance. Versi lintas instance butuh penyimpanan bersama dan masuk Fase 2
 * (`docs/discovery/PLAN.md`); dicatat juga di `docs/bheesa/roadmap.md`.
 */
import { BATAS } from './config';

interface Jendela {
  menit: { mulai: number; n: number };
  jam: { mulai: number; n: number };
}

const g = globalThis as typeof globalThis & { __bheesaBatas?: Map<string, Jendela> };
const peta = () => (g.__bheesaBatas ??= new Map());

const MENIT = 60_000;
const JAM = 3_600_000;

export interface HasilBatas {
  boleh: boolean;
  /** Detik sampai kuota berikutnya terbuka; hanya saat `boleh === false`. */
  tungguDetik: number;
}

/** Menghitung satu permintaan. Dipanggil sekali per pertanyaan. */
export function cekBatas(userId: string, now = Date.now()): HasilBatas {
  const m = peta();
  const j = m.get(userId) ?? { menit: { mulai: now, n: 0 }, jam: { mulai: now, n: 0 } };
  if (now - j.menit.mulai >= MENIT) j.menit = { mulai: now, n: 0 };
  if (now - j.jam.mulai >= JAM) j.jam = { mulai: now, n: 0 };

  if (j.menit.n >= BATAS.rate.pertanyaanPerMenit) {
    m.set(userId, j);
    return { boleh: false, tungguDetik: Math.ceil((MENIT - (now - j.menit.mulai)) / 1000) };
  }
  if (j.jam.n >= BATAS.rate.pertanyaanPerJam) {
    m.set(userId, j);
    return { boleh: false, tungguDetik: Math.ceil((JAM - (now - j.jam.mulai)) / 1000) };
  }

  j.menit.n += 1;
  j.jam.n += 1;
  m.set(userId, j);
  return { boleh: true, tungguDetik: 0 };
}

/** Hanya untuk uji. */
export const resetBatas = () => peta().clear();
