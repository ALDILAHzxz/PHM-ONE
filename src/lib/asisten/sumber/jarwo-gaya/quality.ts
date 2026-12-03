/**
 * Fixture kualitas (SPEC §A3, §A4). Bagian B §3.3 mencatat 471 NG dengan **dua
 * denominator berbeda** pada dua panel:
 *
 *   471 / 273.769 = 1.720 ppm   (panel tren NG harian)
 *   471 / 124.141 = 3.794 ppm   (panel item ber-NG terbanyak)
 *
 * §A2.4 melarang menggabungkan atau merata-ratakan keduanya. Karena itu fixture
 * ini **tidak** menyediakan satu angka PPM tunggal: ia selalu mengembalikan dua
 * entri berlabel, dan tool yang memakainya wajib menampilkan keduanya.
 */
import { bagi, BIBIT, ppm, RENTANG_ACUAN, TANGGAL_ACUAN } from './dasar';

export const TOTAL_NG = 471;

/** Dua basis pengukuran yang keduanya sah, pada tahap yang sama tetapi cakupan berbeda. */
export const BASIS_PPM = [
  { label: 'Produksi seluruh lini', produksi: 273_769, panel: 'Tren NG harian' },
  { label: 'Produksi item ber-NG', produksi: 124_141, panel: 'Item ber-NG terbanyak' },
] as const;

export interface AngkaPpm {
  label: string;
  panel: string;
  ng: number;
  produksi: number;
  ppm: number;
}

export const semuaPpm = (ng = TOTAL_NG): AngkaPpm[] =>
  BASIS_PPM.map((b) => ({ label: b.label, panel: b.panel, ng, produksi: b.produksi, ppm: ppm(ng, b.produksi) }));

export const PERINGATAN_PPM =
  'Dua angka PPM di bawah memakai penyebut yang berbeda dan tidak boleh digabung atau dirata-rata.';

// --- Tren harian -----------------------------------------------------------------

/** Tercatat: maksimum 219 (1 Des), minimum 50 (3 Des), rerata 157 dari 3 hari. */
const HARIAN: readonly (readonly [string, number])[] = [
  ['2026-12-01', 219],
  ['2026-12-02', 202],
  ['2026-12-03', 50],
];

export interface HariNg {
  tanggal: string;
  ng: number;
}

export const trenHarian = (): HariNg[] => HARIAN.map(([tanggal, ng]) => ({ tanggal, ng }));

// --- Item ber-NG terbanyak -------------------------------------------------------

/**
 * Bagian B panel 8 mencatat 10 item teratas berjumlah 368, dengan dua teratas
 * 119 (32%) dan 84 (23%), dan tiga teratas 65%. Nilai ketiga ke bawah tidak
 * tercatat, jadi delapan baris terakhir **kami isi sendiri** agar jumlahnya pas
 * 368 — karena itu ditandai `synthetic`.
 */
const ITEM_TERATAS: readonly (readonly [string, number, boolean])[] = [
  ['WIP 3/4 TIG WELD JT EXH 3 B6H', 119, false],
  ['WIP 3/4 JT EXH 5 B6H', 84, false],
  ['WIP 2/4 BRACKET MUFFLER B6H', 36, true],
  ['WIP 1/4 PIPE EXH 2 K2L', 28, true],
  ['WIP 3/4 FLANGE EXH 1 B6H', 22, true],
  ['WIP 2/4 TAIL PIPE K2L', 19, true],
  ['WIP 1/4 BRACKET STAY B6H', 17, true],
  ['WIP 4/4 JT EXH 4 K2L', 15, true],
  ['WIP 2/4 PROTECTOR EXH B6H', 14, true],
  ['WIP 1/4 CLAMP EXH K2L', 14, true],
];

export const TOTAL_ITEM_TERATAS = 368;
/** Panel menyebut 39 item ber-NG seluruhnya; 10 teratas hanya sebagian. */
export const JUMLAH_ITEM_BER_NG = 39;

export interface ItemNg {
  item: string;
  ng: number;
  porsi: number;
  synthetic: boolean;
}

export function itemTerbanyak(limit = 10): ItemNg[] {
  return ITEM_TERATAS.slice(0, limit).map(([item, ng, synthetic]) => ({
    item,
    ng,
    porsi: Math.round((ng / TOTAL_ITEM_TERATAS) * 1000) / 10,
    synthetic,
  }));
}

// --- Pareto jenis NG -------------------------------------------------------------

/**
 * Bagian B panel 7: grafiknya ada, tetapi **label dan nilainya tidak tercatat**.
 * §A4 melarang mengisinya sebagai fakta. Jadi seluruh baris di sini synthetic,
 * dan jumlahnya dibuat pas 471 lewat pembagian deterministik.
 */
const JENIS_NG = ['Dented', 'Welding defect', 'Dimensi di luar toleransi', 'Scratch', 'Burry', 'Crack', 'Lain-lain'] as const;

export interface JenisNgBaris {
  jenis: string;
  ng: number;
  porsi: number;
  synthetic: true;
}

export function paretoJenis(): JenisNgBaris[] {
  const nilai = bagi(TOTAL_NG, JENIS_NG.length, BIBIT.quality, 8);
  return JENIS_NG.map((jenis, i) => ({
    jenis,
    ng: nilai[i],
    porsi: Math.round((nilai[i] / TOTAL_NG) * 1000) / 10,
    synthetic: true as const,
  })).sort((a, b) => b.ng - a.ng);
}

export const PERINGATAN_PARETO_JENIS =
  'Rincian jenis NG tidak tercatat pada observasi sumber, jadi angka per jenis di bawah adalah data simulasi; hanya totalnya yang mengacu snapshot.';

// --- Ringkasan -------------------------------------------------------------------

export interface RingkasanQuality {
  tanggal: string;
  ng: number;
  jumlahItemBerNg: number;
  ppm: AngkaPpm[];
  harian: HariNg[];
  item: ItemNg[];
  jenis: JenisNgBaris[];
}

export function ringkasanQuality(kelompok: 'day' | 'item' | 'type' = 'day', limit = 10): RingkasanQuality {
  return {
    tanggal: TANGGAL_ACUAN,
    ng: TOTAL_NG,
    jumlahItemBerNg: JUMLAH_ITEM_BER_NG,
    ppm: semuaPpm(),
    harian: kelompok === 'day' ? trenHarian() : [],
    item: kelompok === 'item' ? itemTerbanyak(limit) : [],
    jenis: kelompok === 'type' ? paretoJenis() : [],
  };
}

export const PERIODE_QUALITY = { ...RENTANG_ACUAN, label: '1–3 Desember 2026' } as const;
