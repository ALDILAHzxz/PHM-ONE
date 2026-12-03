/**
 * Dasar fixture bergaya Jarwo (SPEC §A4).
 *
 * Tiga aturan yang mengikat seluruh folder ini:
 *
 * 1. **Deterministik.** Tidak ada `Math.random()`. Yang perlu variasi memakai
 *    `Prng` berbibit tetap, yaitu generator yang sudah dipakai data demo Proto.
 * 2. **Terisolasi.** Tidak ada satu pun impor dari `src/lib/data/*`. Fixture ini
 *    tidak boleh bisa tercampur dengan data Proto, bahkan karena kecelakaan.
 * 3. **Berlabel.** Angka yang tidak tercatat di Bagian B spesifikasi ditandai
 *    `synthetic: true`, supaya tidak pernah dibaca sebagai fakta.
 *
 * Angka dasarnya mengacu snapshot 3 Desember 2026 di Bagian B §3.3 dan
 * Lampiran A. Totalnya dijaga tes, bukan dipercaya begitu saja.
 */
import { Prng } from '../../../data/seed/prng';

/** Bibit tetap: satu nilai per domain agar deret angkanya tidak saling menggeser. */
export const BIBIT = { delivery: 20261203, quality: 20261204, production: 20261205, openItems: 20261206 } as const;

export const prng = (bibit: number) => new Prng(bibit);

/** Tanggal acuan snapshot fixture. Tetap, supaya angkanya tidak berubah sendiri. */
export const TANGGAL_ACUAN = '2026-12-03';
export const RENTANG_ACUAN = { from: '2026-12-01', to: '2026-12-03' } as const;

/**
 * Membagi `total` ke `n` bagian secara deterministik. Bagian terakhir diisi
 * sisanya, jadi jumlahnya **selalu** tepat `total` — tidak ada selisih
 * pembulatan yang nanti membuat angka di layar tidak konsisten.
 */
export function bagi(total: number, n: number, bibit: number, minimum = 0): number[] {
  if (n <= 0) return [];
  if (n === 1) return [total];
  const r = prng(bibit);
  const bobot = Array.from({ length: n }, () => 0.4 + r.next());
  const jumlahBobot = bobot.reduce((a, b) => a + b, 0);
  const keluar: number[] = [];
  let sisa = total;
  for (let i = 0; i < n - 1; i++) {
    const maksimal = sisa - minimum * (n - 1 - i);
    const nilai = Math.max(minimum, Math.min(maksimal, Math.round((total * bobot[i]) / jumlahBobot)));
    keluar.push(nilai);
    sisa -= nilai;
  }
  keluar.push(sisa);
  return keluar;
}

export const persen = (bagian: number, dari: number): number => (dari === 0 ? 0 : Math.round((bagian / dari) * 1000) / 10);

export const ppm = (ng: number, produksi: number): number => (produksi === 0 ? 0 : Math.round((ng / produksi) * 1_000_000));

/** Penanda asal satu angka, supaya UI dan model tahu mana yang bukan fakta. */
export interface Asal {
  /** `true` = angka ini kami isi sendiri karena tidak tercatat di spesifikasi. */
  synthetic: boolean;
}
