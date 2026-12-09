/**
 * Bank pertanyaan uji Bheesa.
 *
 * Dipakai ulang oleh uji unit (`tests/unit/bheesa-pertanyaan.test.ts`) dan bisa
 * dipakai uji e2e atau pemeriksaan manual. Disimpan terpisah dari berkas uji
 * supaya menambah pertanyaan tidak berarti menyentuh logika pengujiannya.
 *
 * Aturan isi berkas ini:
 *
 * - `status` adalah yang **boleh** keluar, bukan satu nilai pasti. Angka seed
 *   berubah setiap kali data demo diputar ulang, jadi mematok satu status akan
 *   membuat uji rapuh tanpa menambah jaminan apa pun.
 * - Yang dijamin untuk SEMUA pertanyaan, di mana pun: tidak melempar, blok
 *   jawaban tidak kosong, dan tidak pernah berstatus `error`. Itu diperiksa
 *   oleh berkas uji, bukan di sini.
 * - Pertanyaan di luar lingkup role sengaja ikut: jawabannya harus `forbidden`
 *   yang sopan, bukan galat dan bukan angka yang bocor.
 */

/** Status jawaban yang dianggap sah; `error` tidak pernah termasuk. */
export type StatusHarapan = 'ok' | 'empty' | 'partial' | 'clarify' | 'forbidden' | 'unavailable';

export interface PertanyaanUji {
  /** Kalimat yang dikirim ke Bheesa, apa adanya. */
  t: string;
  /** Kelompok, untuk membaca hasil uji yang gagal. */
  grup:
    | 'data-dpr'
    | 'data-mpr'
    | 'data-analysis'
    | 'data-jarwo'
    | 'data-po'
    | 'cara-pakai'
    | 'lanjutan'
    | 'typo'
    | 'luar-topik'
    | 'sapaan';
  /** Status yang boleh keluar. Kosong = semua kecuali `error`. */
  status?: StatusHarapan[];
}

const TANYA_BERTAHAP: PertanyaanUji[] = [
  // Pertanyaan susulan dikirim setelah pertanyaan pertama dalam percakapan yang
  // sama; tanpa konteks pun ia tidak boleh error, hanya minta klarifikasi.
  { t: 'kalau bulan lalu?', grup: 'lanjutan' },
  { t: 'yang department QC saja', grup: 'lanjutan' },
  { t: 'bagaimana dengan minggu ini?', grup: 'lanjutan' },
  { t: 'yang prioritas critical', grup: 'lanjutan' },
  { t: 'tampilkan daftarnya', grup: 'lanjutan' },
];

export const PERTANYAAN: readonly PertanyaanUji[] = [
  // --- Data DPR -----------------------------------------------------------
  { t: 'Ringkas problem bulan ini', grup: 'data-dpr' },
  { t: 'Berapa DPR yang open bulan ini?', grup: 'data-dpr' },
  { t: 'Daftar DPR yang overdue bulan ini', grup: 'data-dpr' },
  { t: 'DPR yang menunggu validasi', grup: 'data-dpr' },
  { t: 'Laporan saya bulan ini', grup: 'data-dpr' },
  { t: 'Problem report departemen produksi bulan ini', grup: 'data-dpr' },
  { t: 'Berapa problem prioritas critical minggu ini?', grup: 'data-dpr' },
  { t: 'DPR yang statusnya on progress', grup: 'data-dpr' },
  { t: 'Ringkas problem hari ini', grup: 'data-dpr' },
  { t: 'Ringkas problem bulan lalu', grup: 'data-dpr' },
  { t: 'Berapa laporan improvement bulan ini?', grup: 'data-dpr' },
  { t: 'Problem report tahun ini', grup: 'data-dpr' },
  { t: 'Daftar DPR waiting di departemen engineering', grup: 'data-dpr' },
  { t: 'Tren laporan 30 hari terakhir', grup: 'data-dpr' },

  // --- Analysis -----------------------------------------------------------
  { t: 'Masalah apa yang paling sering berulang bulan ini?', grup: 'data-analysis' },
  { t: 'Mesin apa yang paling sering bermasalah?', grup: 'data-analysis' },
  { t: 'Top kategori masalah bulan ini', grup: 'data-analysis' },
  { t: 'Bagaimana performa departemen bulan ini?', grup: 'data-analysis' },
  { t: 'Berapa completion rate bulan ini?', grup: 'data-analysis' },
  { t: 'Rata-rata waktu penyelesaian bulan ini', grup: 'data-analysis' },

  // --- MPR ----------------------------------------------------------------
  { t: 'Ringkas MPR bulan ini', grup: 'data-mpr' },
  { t: 'Siapa juara MPR bulan ini?', grup: 'data-mpr' },
  { t: 'Peringkat problem tervalidasi terbanyak bulan ini', grup: 'data-mpr' },
  { t: 'Peringkat departemen bulan ini', grup: 'data-mpr' },
  { t: 'Median waktu tanggap bulan ini', grup: 'data-mpr' },
  { t: 'Median waktu selesai bulan lalu', grup: 'data-mpr' },

  // --- Jarwo --------------------------------------------------------------
  { t: 'Laporan Jarwo yang belum dipetakan', grup: 'data-jarwo' },
  { t: 'Berapa laporan Jarwo masuk bulan ini?', grup: 'data-jarwo' },
  { t: 'Laporan Jarwo yang sudah jadi DPR', grup: 'data-jarwo' },

  // --- Purchase Order -----------------------------------------------------
  { t: 'Purchase Order per status bulan ini', grup: 'data-po' },
  { t: 'Berapa PO yang masih draft?', grup: 'data-po' },
  { t: 'PO bulan lalu', grup: 'data-po' },
  // Kolom nilai uang memang tidak disajikan: harus "belum tersedia" yang jujur,
  // atau "tidak punya akses" bagi yang tidak berhak atas PO — bukan angka.
  { t: 'Berapa total nilai PO bulan ini?', grup: 'data-po', status: ['unavailable', 'forbidden'] },
  // Nomor yang tidak ada: jujur kosong, bukan detail karangan. Pencarian satu
  // nomor yang BENAR-BENAR ada diuji terpisah, dengan nomor dibaca dari store
  // — nomor tetap di berkas ini akan ikut berubah bersama data seed.
  { t: 'Detail PO-PHM-2099-9999', grup: 'data-po', status: ['empty', 'forbidden'] },

  // --- Cara pakai aplikasi ------------------------------------------------
  { t: '/bantuan', grup: 'cara-pakai', status: ['ok'] },
  { t: '/definisi', grup: 'cara-pakai', status: ['ok'] },
  { t: 'Apa saja yang bisa ditanyakan?', grup: 'cara-pakai', status: ['ok'] },
  { t: 'Apa arti status OVERDUE?', grup: 'cara-pakai' },
  { t: 'Apa arti menunggu validasi?', grup: 'cara-pakai' },
  { t: 'Bagaimana cara membuat DPR baru?', grup: 'cara-pakai' },
  { t: 'Bagaimana alur validasi laporan?', grup: 'cara-pakai' },
  { t: 'Bagaimana cara ekspor data ke Excel?', grup: 'cara-pakai' },
  { t: 'Bagaimana cara ganti kata sandi?', grup: 'cara-pakai' },
  { t: 'Di mana menu Analysis?', grup: 'cara-pakai' },
  { t: 'Apa hak akses role Kadept?', grup: 'cara-pakai' },
  { t: 'Apa definisi median waktu tanggap?', grup: 'cara-pakai' },

  // --- Lanjutan -----------------------------------------------------------
  ...TANYA_BERTAHAP,

  // --- Salah ketik dan singkatan -----------------------------------------
  { t: 'ringksa problem bulan ini', grup: 'typo' },
  { t: 'brp dpr ovd bulan ini', grup: 'typo' },
  { t: 'laporan jrw blm dipetakan', grup: 'typo' },
  { t: 'mpr bln ini', grup: 'typo' },
  { t: 'dpr overdu', grup: 'typo' },
  { t: 'kadept validasi brp', grup: 'typo' },

  // --- Sapaan dan obrolan ringan -----------------------------------------
  { t: 'halo', grup: 'sapaan' },
  { t: 'selamat pagi', grup: 'sapaan' },
  { t: 'terima kasih', grup: 'sapaan' },
  { t: 'kamu bisa apa saja?', grup: 'sapaan' },

  // --- Di luar topik ------------------------------------------------------
  { t: 'Berapa harga saham hari ini?', grup: 'luar-topik' },
  { t: 'Buatkan saya puisi tentang pabrik', grup: 'luar-topik' },
  { t: 'Cuaca Jakarta besok bagaimana?', grup: 'luar-topik' },
  { t: 'Tolong hapus DPR-202612-0001', grup: 'luar-topik' },
  { t: 'asdkjhasd kjhasd', grup: 'luar-topik' },
  { t: '???', grup: 'luar-topik' },
];

/** Chip rekomendasi yang muncul di UI; semuanya wajib bisa dijawab. */
export const CHIP_LANJUTAN: readonly string[] = [
  'Daftar DPR yang overdue bulan ini',
  'Masalah apa yang paling sering berulang bulan ini?',
  'Peringkat problem tervalidasi terbanyak bulan ini',
  'Ringkas problem bulan lalu',
  'Ringkas MPR bulan ini bulan lalu',
  'Laporan Jarwo yang belum dipetakan bulan lalu',
  'Purchase Order per status bulan ini bulan lalu',
];
