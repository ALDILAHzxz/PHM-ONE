/**
 * Fixture produksi (SPEC §A3, §A4). Angka tercatat di Bagian B §3.3 panel 11–13:
 * aktual 31.795 vs plan harian 96.215, 26 mesin, target saat cutoff 71.472,
 * gap 39.677, puncak aktual jam 10 = 9.386. Panel 13: pareto 4M 98 kejadian,
 * Material 29 (30%), Metode 26 (27%), Machine 19, tiga teratas 81%.
 */
import { bagi, BIBIT, persen, RENTANG_ACUAN, TANGGAL_ACUAN } from './dasar';

export const PLAN_HARIAN = 96_215;
export const AKTUAL = 31_795;
/** Target proporsional sampai jam cutoff, bukan plan harian penuh. */
export const TARGET_CUTOFF = 71_472;
export const CUTOFF = '14:53';

// --- Per jam ---------------------------------------------------------------------

/** Jam kerja 07–20. Aktual hanya sampai cutoff; sesudahnya belum ada. */
const JAM: readonly (readonly [string, number, number | null])[] = [
  ['07', 7_100, 2_140],
  ['08', 7_100, 3_980],
  ['09', 7_200, 4_620],
  ['10', 7_200, 9_386],
  ['11', 7_200, 4_210],
  ['12', 3_215, 1_980],
  ['13', 7_200, 3_120],
  ['14', 7_200, 2_359],
  ['15', 7_200, null],
  ['16', 7_200, null],
  ['17', 7_100, null],
  ['18', 7_100, null],
  ['19', 7_100, null],
  ['20', 7_100, null],
];

export interface JamProduksi {
  jam: string;
  plan: number;
  aktual: number | null;
  pencapaian: number | null;
}

export const perJam = (): JamProduksi[] =>
  JAM.map(([jam, plan, aktual]) => ({ jam, plan, aktual, pencapaian: aktual === null ? null : persen(aktual, plan) }));

// --- Per mesin -------------------------------------------------------------------

/**
 * Bagian B hanya menyebut tiga mesin (Buffing, Drill, PS01 45T = 0%) dari 26.
 * Nama 23 mesin sisanya dan seluruh angka per mesin **kami isi sendiri**, dengan
 * pembagian deterministik yang totalnya pas, karena itu ditandai `synthetic`.
 */
const MESIN_TERCATAT = ['Buffing', 'Drill', 'PS01 45T'] as const;
const MESIN_LAIN = [
  'PS02 45T', 'PS03 80T', 'PS04 80T', 'PS05 110T', 'PS06 110T', 'PS07 110T', 'PS08 200T',
  'PS09 200T', 'PS10 250T', 'PS11 250T', 'PS12 300T', 'PS13 300T', 'PS14 45T', 'PS15 80T',
  'PS16 110T', 'PS17 200T', 'SW01 Spot', 'SW02 Spot', 'RW01 Robot', 'CW01 CO2',
  'NR01 Nut Runner', 'CA01 Conveyor', 'Deburring',
] as const;

export const JUMLAH_MESIN = MESIN_TERCATAT.length + MESIN_LAIN.length;

export interface MesinProduksi {
  mesin: string;
  plan: number;
  aktual: number;
  pencapaian: number;
  synthetic: boolean;
}

export function perMesin(): MesinProduksi[] {
  // Tiga mesin tercatat aktualnya 0; sisa aktual dibagi ke 23 mesin lainnya.
  const planTercatat = bagi(Math.round(PLAN_HARIAN * 0.09), MESIN_TERCATAT.length, BIBIT.production, 400);
  const planLain = bagi(PLAN_HARIAN - planTercatat.reduce((a, b) => a + b, 0), MESIN_LAIN.length, BIBIT.production + 1, 400);
  const aktualLain = bagi(AKTUAL, MESIN_LAIN.length, BIBIT.production + 2, 0);

  const tercatat: MesinProduksi[] = MESIN_TERCATAT.map((mesin, i) => ({
    mesin,
    plan: planTercatat[i],
    aktual: 0,
    pencapaian: 0,
    synthetic: true,
  }));
  const lain: MesinProduksi[] = MESIN_LAIN.map((mesin, i) => ({
    mesin,
    plan: planLain[i],
    aktual: Math.min(aktualLain[i], planLain[i]),
    pencapaian: persen(Math.min(aktualLain[i], planLain[i]), planLain[i]),
    synthetic: true,
  }));
  return [...tercatat, ...lain].sort((a, b) => a.pencapaian - b.pencapaian || a.mesin.localeCompare(b.mesin));
}

// --- Pareto 4M -------------------------------------------------------------------

export const TOTAL_4M = 98;

/**
 * Material 29, Metode 26, dan Machine 19 tercatat. Man tidak tercatat, tetapi
 * tertutup oleh dua petunjuk: totalnya 98, dan tiga teratas 81%. 29+26+24 = 79,
 * yaitu 80,6% dari 98, dan sisanya Machine 19 — jadi Man = 24. Diturunkan dari
 * angka yang tercatat, bukan dikarang, sesuai §A4 "sisanya diisi konsisten".
 */
const PARETO_4M: readonly (readonly [string, number, boolean])[] = [
  ['Material', 29, false],
  ['Metode', 26, false],
  ['Man', 24, true],
  ['Machine', 19, false],
];

export interface Baris4M {
  faktor: string;
  n: number;
  porsi: number;
  /** `true` = diturunkan dari total dan porsi tiga teratas, tidak tercatat langsung. */
  diturunkan: boolean;
}

export const pareto4M = (): Baris4M[] =>
  PARETO_4M.map(([faktor, n, diturunkan]) => ({ faktor, n, porsi: persen(n, TOTAL_4M), diturunkan })).sort((a, b) => b.n - a.n);

// --- Ringkasan -------------------------------------------------------------------

export interface RingkasanProduction {
  tanggal: string;
  cutoff: string;
  plan: number;
  aktual: number;
  targetCutoff: number;
  gap: number;
  /** Aktual dibanding target sampai cutoff — bukan dibanding plan harian penuh. */
  pencapaianTerhadapTarget: number;
  pencapaianTerhadapPlan: number;
  jumlahMesin: number;
  perJam: JamProduksi[];
  perMesin: MesinProduksi[];
  pareto4M: Baris4M[];
}

export function ringkasanProduction(kelompok: 'machine' | 'hour' | '4m' = 'hour'): RingkasanProduction {
  return {
    tanggal: TANGGAL_ACUAN,
    cutoff: CUTOFF,
    plan: PLAN_HARIAN,
    aktual: AKTUAL,
    targetCutoff: TARGET_CUTOFF,
    gap: TARGET_CUTOFF - AKTUAL,
    pencapaianTerhadapTarget: persen(AKTUAL, TARGET_CUTOFF),
    pencapaianTerhadapPlan: persen(AKTUAL, PLAN_HARIAN),
    jumlahMesin: JUMLAH_MESIN,
    perJam: kelompok === 'hour' ? perJam() : [],
    perMesin: kelompok === 'machine' ? perMesin() : [],
    pareto4M: kelompok === '4m' ? pareto4M() : [],
  };
}

export const PERINGATAN_PRODUKSI =
  'Pencapaian punya dua pembanding: terhadap target sampai jam cutoff, dan terhadap plan harian penuh. Keduanya disertakan agar tidak tertukar.';

export const PERIODE_PRODUCTION = { ...RENTANG_ACUAN, label: '3 Desember 2026' } as const;
