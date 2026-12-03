/**
 * Metric catalog (SPEC §A2.11), versi `demo-1`.
 *
 * Aturan berkas ini: **mengutip**, tidak merumuskan ulang. Setiap metrik yang
 * berasal dari data Proto menyebut berkas dan fungsi yang menghitungnya, supaya
 * tidak pernah ada dua definisi yang berbeda untuk angka yang sama. Bila rumus
 * di kode berubah, entri di sini yang harus menyusul — bukan sebaliknya.
 */
import type { Metrik } from './amplop';

export const VERSI_METRIK = 'demo-1';

type Entri = Omit<Metrik, 'version' | 'numerator' | 'denominator' | 'denominator_label'> & {
  /** Di mana angka ini sebenarnya dihitung. Kosong untuk metrik fixture. */
  sumberKode?: string;
  catatan?: string;
};

const KATALOG = {
  // --- DPR -----------------------------------------------------------------------
  dpr_total: {
    name: 'Jumlah DPR',
    formula: 'Banyaknya laporan dalam ruang lingkup pengguna pada filter yang diberikan.',
    unit: 'laporan',
    sumberKode: 'src/lib/data/repositories/reports.ts → saring()',
    catatan: 'Ruang lingkup diterapkan di dalam kueri lewat dalamLingkup(), sama seperti halaman DPR.',
  },
  dpr_overdue: {
    name: 'DPR overdue',
    formula: 'dueDate != null DAN dueDate < hari ini DAN status bukan COMPLETED/CANCELLED.',
    unit: 'laporan',
    sumberKode: 'src/lib/report/status.ts → isOverdue()',
    catatan: 'Dimensi TERPISAH dari status: jangan dijumlahkan ke angka status.',
  },
  dpr_aging: {
    name: 'Aging',
    formula: 'Hari dari reportedAt sampai verifiedAt bila COMPLETED, selain itu sampai hari ini.',
    unit: 'hari',
    sumberKode: 'src/lib/report/status.ts → agingHari()',
  },

  // --- Analysis ------------------------------------------------------------------
  analysis_completion_rate: {
    name: 'Completion rate tervalidasi',
    formula: 'Laporan periode ini yang tervalidasi dibagi total laporan periode ini, dalam persen.',
    unit: '%',
    sumberKode: 'src/lib/analysis.ts → analisis().completionRate',
    catatan: 'Pembilangnya memakai definisi tervalidasi yang ketat, lihat mpr_tervalidasi.',
  },
  analysis_repeat: {
    name: 'Problem berulang',
    formula: 'Pengelompokan laporan menurut mesin atau deskripsi ternormalisasi; kunci dengan n >= ambang.',
    unit: 'kejadian',
    sumberKode: 'src/lib/analysis.ts → analisis().berulang',
  },
  analysis_rata_selesai: {
    name: 'Rata-rata penyelesaian',
    formula: 'Rata-rata jam dari createdAt sampai verifiedAt, hanya laporan tervalidasi.',
    unit: 'jam',
    sumberKode: 'src/lib/analysis.ts → analisis().rataSelesai',
  },

  // --- MPR -----------------------------------------------------------------------
  mpr_tervalidasi: {
    name: 'Tervalidasi',
    formula:
      'status = COMPLETED DAN ada verifiedById DAN ada verifiedAt DAN validatornya bukan orang yang terlibat langsung pada laporan itu.',
    unit: 'laporan',
    sumberKode: 'src/lib/mpr/index.ts → tervalidasi()',
    catatan: 'Lebih ketat daripada COMPLETED. Seluruh angka MPR memakai definisi ini.',
  },
  mpr_median_tanggap: {
    name: 'Median waktu tanggap',
    formula: 'Median jam dari createdAt sampai riwayat pertama yang menandai penanganan dimulai.',
    unit: 'jam',
    sumberKode: 'src/lib/mpr/index.ts → tanggap(), kpi()',
  },
  mpr_median_selesai: {
    name: 'Median waktu penyelesaian',
    formula: 'Median jam dari createdAt sampai verifiedAt, hanya laporan tervalidasi.',
    unit: 'jam',
    sumberKode: 'src/lib/mpr/index.ts → selesai(), kpi()',
  },
  mpr_kelayakan_peringkat: {
    name: 'Kelayakan peringkat',
    formula: 'Minimal 3 problem tervalidasi; urut jumlah terbanyak, lalu median penyelesaian tercepat.',
    unit: 'laporan',
    sumberKode: 'src/lib/mpr/index.ts → MIN_PROBLEM, terbaikUser()',
    catatan: 'Bukan penilaian HR.',
  },

  // --- Inbox Jarwo ---------------------------------------------------------------
  jarwo_belum_ditangani: {
    name: 'Laporan Jarwo belum ditangani',
    formula: 'jarwoStatus = TERBUKA DAN belum tertaut ke DPR.',
    unit: 'laporan',
    sumberKode: 'src/lib/data/repositories/jarwo.ts → belumDitangani()',
  },
  jarwo_belum_dipetakan: {
    name: 'Laporan Jarwo belum dipetakan',
    formula: 'departmentId masih null.',
    unit: 'laporan',
    sumberKode: 'src/lib/data/repositories/jarwo.ts → saringJarwo()',
  },

  // --- Purchase Order ------------------------------------------------------------
  po_jumlah: {
    name: 'Jumlah Purchase Order',
    formula: 'Banyaknya PO pada filter status/periode. Tanpa nilai uang.',
    unit: 'PO',
    sumberKode: 'src/lib/data/repositories/po.ts → daftarPo()',
    catatan: 'Nilai uang sengaja tidak pernah dikembalikan (§A3).',
  },

  // --- Fixture gaya Jarwo (simulasi) ---------------------------------------------
  delivery_pencapaian: {
    name: 'Pencapaian pengiriman',
    formula: 'Qty terkirim dibagi qty plan, dalam persen.',
    unit: '%',
    catatan: 'Data simulasi. Di sumber aslinya, kiriman lampau dapat memenuhi kewajiban — aturan itu belum dikonfirmasi.',
  },
  quality_ppm: {
    name: 'PPM',
    formula: 'Jumlah NG dibagi jumlah produksi, dikali 1.000.000.',
    unit: 'ppm',
    stage: 'qc_proses',
    catatan:
      'Denominatornya berbeda antar panel di sumber aslinya. PPM dari denominator berbeda TIDAK boleh digabung atau dirata-rata; tampilkan keduanya berlabel (§A2.4).',
  },
  quality_ng: {
    name: 'NG',
    formula: 'Banyaknya item yang dinyatakan Not Good pada pemeriksaan QC proses, sebelum rework.',
    unit: 'pcs',
    stage: 'qc_proses',
    catatan: 'Tidak termasuk retur, komplain pelanggan, maupun kerusakan stok gudang.',
  },
  production_pencapaian: {
    name: 'Pencapaian produksi',
    formula: 'Qty aktual dibagi qty plan, dalam persen.',
    unit: '%',
    catatan: 'Data simulasi.',
  },
  production_pareto_4m: {
    name: 'Pareto problem 4M',
    formula: 'Banyaknya kejadian dikelompokkan menurut Man, Machine, Material, Metode.',
    unit: 'kejadian',
    catatan: 'Klasifikasi 4M pada data simulasi; pemetaan sebenarnya belum dikonfirmasi.',
  },
} as const satisfies Record<string, Entri>;

export type NamaMetrik = keyof typeof KATALOG;

export const DAFTAR_METRIK = KATALOG;

export interface AngkaMetrik {
  numerator?: number;
  denominator?: number;
  denominator_label?: string;
}

/**
 * Entri katalog menjadi `Metrik` untuk amplop hasil. `angka` dipakai metrik yang
 * punya pembilang/penyebut — terutama PPM, yang §A2.4 wajibkan selalu membawa
 * penyebut berlabel supaya tidak bisa dirata-rata diam-diam.
 */
export function metrik(nama: NamaMetrik, angka?: AngkaMetrik): Metrik {
  const e = KATALOG[nama];
  return {
    name: e.name,
    version: VERSI_METRIK,
    formula: e.formula,
    unit: e.unit,
    ...('stage' in e && e.stage ? { stage: e.stage } : {}),
    ...(angka?.numerator !== undefined ? { numerator: angka.numerator } : {}),
    ...(angka?.denominator !== undefined ? { denominator: angka.denominator } : {}),
    ...(angka?.denominator_label ? { denominator_label: angka.denominator_label } : {}),
  };
}

/** Catatan metrik, bila ada. UI menampilkannya di baris meta. */
export const catatanMetrik = (nama: NamaMetrik): string | null =>
  'catatan' in KATALOG[nama] ? (KATALOG[nama].catatan as string) : null;

/** Di mana angka itu dihitung. Kosong untuk metrik fixture. */
export const sumberKodeMetrik = (nama: NamaMetrik): string | null =>
  'sumberKode' in KATALOG[nama] ? (KATALOG[nama].sumberKode as string) : null;
