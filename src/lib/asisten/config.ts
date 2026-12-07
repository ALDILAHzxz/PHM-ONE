/**
 * Konfigurasi Asisten Analitik. SPEC §A2 meminta semua keputusan atas pertanyaan
 * terbuka diletakkan di satu berkas agar mudah diubah tanpa menyentuh tool.
 *
 * Tidak ada logika data di sini — hanya keputusan dan batas.
 */
import type { AlasanHasil, ModeData } from './amplop';
import type { Role } from '../types';

// --- Mode data (§A4) -------------------------------------------------------------

/**
 * `DATA_MODE` **berbeda guna** dari `DEMO_MODE` dan tidak boleh disatukan:
 *   - `DEMO_MODE`  : banner demo, sandi demo, bypass wajib-ganti-sandi.
 *   - `DATA_MODE`  : apakah domain fixture gaya Jarwo menjawab, atau `unavailable`.
 * Menyatukannya akan mematikan banner demo, atau membocorkan fixture di
 * production. Lihat `docs/discovery/AUDIT.md` §8.5.
 *
 * Dibaca saat dipanggil, bukan saat modul dimuat, supaya uji bisa mengubahnya.
 */
export const modeData = (): ModeData => (process.env.DATA_MODE === 'production' ? 'production' : 'demo');

export const isModeDemo = (): boolean => modeData() === 'demo';

// --- Batas (§A6) -----------------------------------------------------------------

export const BATAS = {
  /** Rentang periode terpanjang yang dilayani. */
  bulanMaks: 12,
  /** `limit` terbesar untuk tool yang mengembalikan daftar. */
  limitMaks: 50,
  limitBawaan: 10,
  /** Batas waktu satu pemanggilan tool. */
  timeoutMs: 10_000,
  /** Rate limit per pengguna. */
  rate: { pertanyaanPerMenit: 20, pertanyaanPerJam: 200 },
  /** Riwayat per pengguna (§A2.9). */
  riwayat: { maksEntri: 50, retensiHari: 30 },
} as const;

export const batasiLimit = (n: number | undefined): number =>
  Math.min(BATAS.limitMaks, Math.max(1, Math.floor(n ?? BATAS.limitBawaan)));

// --- Metrik yang sengaja tidak dijawab (§A2.3, §A2.5, §A6) ------------------------

/**
 * Domain yang **selalu** `unavailable`, beserta alasan baku dan kalimat jujurnya.
 * Jangan pernah mengarang angka untuk ini.
 */
export const TAK_TERSEDIA: Record<string, { reason: AlasanHasil; pesan: string; alternatif?: string }> = {
  sales: {
    reason: 'no_source',
    pesan: 'Data penjualan belum tersedia: tidak ada sumbernya di sistem ini.',
    alternatif: 'Data pengiriman pun belum ada di Proto; yang tersedia adalah Purchase Order, yaitu pembelian — bukan penjualan.',
  },
  oee: {
    reason: 'definition_not_verified',
    pesan: 'OEE belum bisa dihitung: rumus dan pembagian shift-nya belum dikonfirmasi PHM.',
  },
  '2hk': {
    reason: 'definition_not_verified',
    pesan: '2HK belum bisa dihitung: definisinya belum dikonfirmasi PHM.',
  },
  inventory: {
    reason: 'no_source',
    pesan: 'Data inventory belum tersedia: tidak ada sumbernya di sistem ini.',
  },
  // Keempat domain berikut hanya ada sebagai fixture gaya Jarwo. Fixture itu
  // sengaja TIDAK terdaftar di registri yang bisa dipanggil (docs/discovery/PLAN.md
  // Fase 1 butir 2), jadi jawabannya harus "belum tersedia" — bukan angka simulasi
  // yang bisa disalahsangka sebagai data pabrik.
  delivery: {
    reason: 'no_source',
    pesan: 'Angka pengiriman (plan vs terkirim) belum tersedia: Proto belum memuat sumbernya.',
    alternatif: 'Purchase Order memuat tenggat dan qty pembelian, dan DPR berdampak Delivery bisa diringkas.',
  },
  ppm: {
    reason: 'definition_not_verified',
    pesan: 'PPM belum bisa dihitung: penyebutnya berbeda antar panel di sumber aslinya dan belum direkonsiliasi.',
    alternatif: 'Yang bisa diringkas adalah DPR berdampak Quality dan kategori masalahnya.',
  },
  production: {
    reason: 'no_source',
    pesan: 'Pencapaian produksi (plan vs aktual) belum tersedia: Proto belum memuat sumbernya.',
  },
  po_nilai: {
    reason: 'out_of_scope',
    pesan: 'Nilai uang Purchase Order tidak disajikan Bheesa: hak lihatnya belum ditetapkan pemilik data.',
    alternatif: 'Jumlah PO, status, vendor, qty dan tenggatnya tetap bisa diringkas.',
  },
};

// --- Definisi istilah ambigu (§A2.6, §A2.7) --------------------------------------

/** "Item rusak" = NG pada QC proses. Kalimat ini wajib ikut di jawabannya. */
export const DEFINISI_RUSAK = {
  arti: 'NG (Not Good) pada pemeriksaan QC proses, sebelum rework.',
  tidakTermasuk: ['retur pelanggan', 'komplain pelanggan', 'kerusakan stok di gudang'],
} as const;

/** Kriteria "karyawan terbaik" yang ditawarkan sebagai chip. */
/**
 * Hanya dua kriteria yang benar-benar punya sumber di Proto, dan keduanya dari
 * MPR. Produksi dan kuis dibiarkan terdaftar dengan `tersedia: false` supaya UI
 * bisa menyebutkannya sebagai belum ada — menghapusnya akan membuat pertanyaan
 * "terbaik menurut produksi" dijawab seolah pertanyaannya tidak pernah ada.
 */
export const KRITERIA_TERBAIK = [
  { value: 'mpr_validated', label: 'Problem tervalidasi terbanyak (MPR)', tersedia: true },
  { value: 'mpr_cepat', label: 'Penyelesaian tercepat (median MPR)', tersedia: true },
  { value: 'dept', label: 'Peringkat per departemen', tersedia: true },
  { value: 'production', label: 'Output produksi (pcs)', tersedia: false },
  { value: 'quiz', label: 'Kuis', tersedia: false },
] as const;

export type KriteriaTerbaik = (typeof KRITERIA_TERBAIK)[number]['value'];

/** Dipakai bila pengguna tidak memilih kriteria (§A2.7). */
export const KRITERIA_TERBAIK_BAWAAN: KriteriaTerbaik = 'mpr_validated';

/** Wajib ikut di setiap jawaban peringkat orang. */
export const CATATAN_PERINGKAT =
  'Angka ini hanya mengukur satu sisi kinerja pada periode tersebut, bukan penilaian HR.';

// --- Domain gaya Jarwo → departemen (§A5) ----------------------------------------

export const DOMAIN_JARWO = ['delivery', 'quality', 'production', 'open_items'] as const;
export type DomainJarwo = (typeof DOMAIN_JARWO)[number];

/**
 * Departemen mana yang berhak melihat domain gaya Jarwo mana. §A5 menulis
 * "domain departemennya saja (Produksi/PPIC/QC)" tetapi hanya menyebut 3 dari 11
 * departemen yang ada, jadi pemetaannya dibuat eksplisit di sini.
 *
 * Departemen yang tidak terdaftar mendapat `forbidden` — **bukan** data kosong
 * tanpa penjelasan, supaya pengguna tahu itu soal akses, bukan soal data.
 * PIMPINAN dan ADMIN selalu melihat semua (§A5).
 */
export const DEPT_DOMAIN: Record<DomainJarwo, readonly string[]> = {
  delivery: ['ppic', 'produksi'],
  quality: ['qc-proses', 'q-gate'],
  production: ['produksi', 'ppic'],
  open_items: ['ppic', 'produksi', 'qc-proses', 'q-gate', 'purchasing'],
};

export const LINTAS_DEPARTEMEN: readonly Role[] = ['PIMPINAN', 'ADMIN'];

/** Apakah role+departemen ini berhak atas satu domain gaya Jarwo. */
export function bolehDomainJarwo(role: Role, departmentId: string, domain: DomainJarwo): boolean {
  if (LINTAS_DEPARTEMEN.includes(role)) return true;
  // Karyawan tidak mendapat domain gaya Jarwo sama sekali (§A5).
  if (role === 'KARYAWAN') return false;
  return DEPT_DOMAIN[domain].includes(departmentId);
}

// --- Label sumber --------------------------------------------------------------

export const SUMBER = {
  dpr: 'proto.dpr',
  analysis: 'proto.analysis',
  mpr: 'proto.mpr',
  jarwoInbox: 'proto.jarwo_inbox',
  po: 'proto.po',
  jarwoDelivery: 'demo.jarwo_style.delivery',
  jarwoQuality: 'demo.jarwo_style.quality',
  jarwoProduction: 'demo.jarwo_style.production',
  jarwoOpenItems: 'demo.jarwo_style.open_items',
  takAda: 'none',
} as const;

/** Lencana yang harus tampil pada jawaban dari fixture (§A8). */
export const LENCANA_SIMULASI = 'Simulasi gaya Jarwo';

/** Sumber yang berasal dari fixture, bukan data Proto. */
export const isSumberFixture = (source: string): boolean => source.startsWith('demo.jarwo_style.');
