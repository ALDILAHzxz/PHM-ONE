/**
 * Kosakata Bahasa Indonesia untuk pengenal niat. Dipisah dari `parse.ts` supaya
 * menambah sinonim tidak berarti menyentuh logikanya.
 *
 * Semua kata dicocokkan terhadap teks yang sudah dinormalkan: huruf kecil,
 * tanpa tanda baca, spasi tunggal, dan dengan spasi penjaga di kedua ujung —
 * sehingga `' po '` tidak ikut cocok pada kata "pos" atau "laporan".
 */

/** Kata yang menandai satu domain. Dicocokkan sebagai kata utuh. */
export const KATA_DOMAIN = {
  dpr: ['dpr', 'problem', 'problem report', 'laporan problem', 'masalah', 'kendala', 'temuan', 'overdue', 'terlambat', 'telat', 'lewat tempo', 'open', 'terbuka', 'validasi', 'eskalasi', 'kritis', 'critical'],
  analysis: ['analysis', 'analisa', 'analisis', 'berulang', 'repeat', 'sering', 'paling sering', 'completion', 'penyelesaian', 'performa departemen', 'kinerja departemen', 'per departemen', 'rata rata selesai'],
  mpr: ['mpr', 'terbaik', 'peringkat', 'ranking', 'leaderboard', 'juara', 'median', 'tanggap', 'responsif', 'apresiasi', 'the best'],
  jarwo: ['jarwo', 'jrw', 'inbox', 'kotak masuk', 'belum dipetakan', 'belum ditangani', 'petakan', 'customer'],
  po: ['po', 'purchase order', 'pembelian', 'vendor', 'supplier', 'pemasok', 'order beli'],
} as const satisfies Record<string, readonly string[]>;

/**
 * Kata yang **menentukan** domain, bukan hanya menyinggungnya. Bobotnya dua kali
 * kata biasa. Tanpa ini, "peringkat problem tervalidasi" berakhir di domain DPR
 * hanya karena kata "problem" muncul lebih dulu di daftar, padahal "peringkat"
 * jelas menunjuk MPR.
 */
export const KATA_KUAT = {
  dpr: ['dpr', 'problem report'],
  analysis: ['analysis', 'analisa', 'analisis', 'berulang', 'completion'],
  mpr: ['mpr', 'peringkat', 'ranking', 'leaderboard', 'juara', 'the best', 'median'],
  jarwo: ['jarwo', 'jrw'],
  po: ['po', 'purchase order', 'vendor', 'supplier'],
} as const satisfies Record<string, readonly string[]>;

/** Kata yang memilih tool di dalam satu domain. */
export const KATA_ALAT = {
  daftar_dpr: ['daftar', 'list', 'sebutkan', 'tampilkan', 'mana saja', 'apa saja', 'yang mana', 'item'],
  ringkasan_dpr: ['ringkas', 'ringkasan', 'berapa', 'jumlah', 'total', 'status', 'rekap', 'sebaran'],
  problem_berulang: ['berulang', 'repeat', 'paling sering', 'sering terjadi', 'terbanyak'],
  performa_departemen: ['performa', 'kinerja', 'completion', 'rate', 'penyelesaian', 'per departemen'],
  peringkat_mpr: ['terbaik', 'peringkat', 'ranking', 'leaderboard', 'juara', 'siapa', 'the best'],
  laporan_bulanan_mpr: ['mpr', 'bulanan', 'median', 'tanggap', 'rekap bulan', 'ringkas mpr'],
  inbox_jarwo: ['jarwo', 'jrw', 'inbox', 'belum dipetakan', 'belum ditangani'],
  ringkasan_po: ['po', 'purchase order', 'pembelian', 'vendor', 'supplier'],
} as const satisfies Record<string, readonly string[]>;

/**
 * Domain yang selalu dijawab "belum tersedia", dipetakan ke kunci `TAK_TERSEDIA`.
 * Urutan penting: yang lebih spesifik lebih dulu, karena "nilai po" harus
 * mengalahkan domain `po` yang memang tersedia.
 */
export const KATA_BELUM: readonly { kunci: string; kata: readonly string[] }[] = [
  { kunci: 'po_nilai', kata: ['nilai po', 'harga po', 'total nilai po', 'rupiah po', 'nilai pembelian', 'biaya po'] },
  { kunci: 'sales', kata: ['penjualan', 'sales', 'omzet', 'omset', 'revenue', 'pendapatan', 'invoice', 'faktur'] },
  { kunci: 'oee', kata: ['oee', 'overall equipment'] },
  { kunci: '2hk', kata: ['2hk', '2 hk', 'dua hari kerja', 'stock 2hk'] },
  { kunci: 'ppm', kata: ['ppm', 'part per million'] },
  { kunci: 'delivery', kata: ['delivery', 'pengiriman', 'terkirim', 'surat jalan', 'achievement kirim', 'kirim hari ini'] },
  { kunci: 'production', kata: ['oee mesin', 'plan vs aktual', 'aktual produksi', 'output produksi', 'pcs produksi', 'achievement produksi', 'hasil produksi'] },
  { kunci: 'inventory', kata: ['inventory', 'stok', 'stock', 'gudang', 'wip'] },
];

/**
 * Sapaan dan basa-basi. Dijawab sopan lalu diarahkan ke fungsi Bheesa, bukan
 * dilempar ke klarifikasi modul — "halo" bukan pertanyaan tentang modul.
 */
export const KATA_SAPAAN = [
  'halo', 'hai', 'hallo', 'hi', 'hey', 'woi', 'assalamualaikum', 'salam',
  'selamat pagi', 'selamat siang', 'selamat sore', 'selamat malam', 'pagi', 'siang', 'sore', 'malam',
  'terima kasih', 'makasih', 'thanks', 'thank you', 'sip', 'oke', 'ok', 'baik', 'mantap', 'siapa kamu', 'siapa anda',
];

/**
 * Permintaan MENULIS. Bheesa baca-saja, jadi ini ditolak dengan jujur dan
 * diarahkan ke halaman tempat aksinya benar-benar bisa dilakukan. Tanpa ini,
 * "tolong hapus DPR-202612-0001" terbaca sebagai permintaan detail record itu
 * dan dijawab seolah-olah perintahnya diterima.
 */
export const KATA_MUTASI = [
  'hapus', 'menghapus', 'buatkan', 'buat dpr untuk', 'tambahkan', 'tambah data', 'ubah status', 'ganti status',
  'validasi laporan ini', 'tolak laporan', 'setujui', 'approve', 'kirim email', 'kirimkan', 'petakan', 'update',
  'perbarui data', 'simpan', 'batalkan laporan', 'tutup laporan', 'assign', 'tugaskan',
];

/** Istilah yang wajib diklarifikasi lebih dulu (SPEC §7, §8.6, §8.7). */
export const KATA_TERBAIK = ['karyawan terbaik', 'orang terbaik', 'pegawai terbaik', 'operator terbaik', 'siapa terbaik', 'siapa yang terbaik', 'terbaik'];
export const KATA_RUSAK = ['item rusak', 'barang rusak', 'produk rusak', 'rusak', 'reject', 'cacat', 'ng'];
/**
 * Kata yang menyebut TOPIK PHM tetapi bukan modul tertentu. Kalimat seperti ini
 * pantas dijawab "modul mana yang Anda maksud?".
 *
 * "bagaimana" dan "gimana" sengaja TIDAK di sini: keduanya kata tanya, bukan
 * topik. Selama keduanya ikut, "Cuaca Jakarta besok bagaimana?" dijawab dengan
 * daftar modul PHM — seolah pertanyaannya memang tentang pabrik.
 */
export const KATA_KABUR = ['performa', 'kinerja', 'laporan', 'data', 'ringkas', 'ringkasan', 'situasi', 'kondisi', 'rekap'];

/**
 * Kata tanya tanpa topik. "Bagaimana kondisinya?" memang pertanyaan PHM yang
 * kabur dan pantas dijawab "modul mana?". "Cuaca Jakarta besok bagaimana?"
 * memakai kata tanya yang sama tetapi membawa subjeknya sendiri — dan itu
 * bukan pertanyaan PHM.
 *
 * Pembedanya dua: kalimatnya sangat pendek (lihat `AMBANG_KATA_KABUR`) DAN
 * tidak ada kata lain selain kata tanya, kata pengisi, atau kata waktu
 * (`KATA_PENGISI`). Revisi 2026-12: "siapa presiden indonesia?" hanya tiga
 * kata, tetapi membawa subjeknya sendiri; dulu dijawab "modul mana?", kini
 * jatuh ke fallback "belum bisa menjawab" yang jujur.
 */
export const KATA_TANYA = ['bagaimana', 'gimana', 'apa', 'berapa', 'kapan', 'siapa', 'kenapa', 'mengapa'];

/** Jumlah kata maksimal agar kata tanya saja dianggap pertanyaan PHM yang kabur. */
export const AMBANG_KATA_KABUR = 3;

/**
 * Kata yang tidak membawa subjek: pengisi percakapan dan penunjuk waktu.
 * "Berapa bulan ini?" tetap kabur (tanya modulnya); "cuaca besok bagaimana"
 * tidak, karena "cuaca" adalah subjek yang bukan milik PHM One.
 */
export const KATA_PENGISI = [
  'ya', 'sih', 'dong', 'deh', 'nih', 'aja', 'saja', 'itu', 'ini', 'yang', 'ada', 'kah', 'nya', 'tuh',
  'sekarang', 'hari', 'minggu', 'bulan', 'tahun', 'lalu', 'kemarin', 'besok', 'tadi', 'kini',
  'saya', 'kita', 'kami', 'di', 'ke', 'dari', 'untuk', 'dengan', 'dan', 'atau', 'sudah', 'belum',
];

/**
 * Penanda bahwa kalimat ini MELANJUTKAN pertanyaan sebelumnya, bukan membuka
 * topik baru: "kalau bulan lalu?", "yang department QC saja", "tampilkan
 * daftarnya".
 *
 * Penanda ini wajib ada sebelum konteks utas diwarisi. Tanpa syarat itu,
 * "Berapa harga saham hari ini?" ikut terwarisi hanya karena menyebut "hari
 * ini" — dan dijawab dengan angka DPR, yang jauh lebih buruk daripada
 * mengaku tidak mengerti.
 */
export const KATA_LANJUT = [
  'kalau', 'kalo', 'klo', 'bagaimana dengan', 'gimana dengan', 'yang', 'terus', 'lalu', 'kemudian',
  'tampilkan', 'sebutkan', 'coba', 'bandingkan', 'itu saja', 'saja', 'juga', 'sekarang',
];

export const KATA_STATUS = {
  OPEN: ['open', 'terbuka', 'belum ditangani'],
  ON_PROGRESS: ['on progress', 'onprogress', 'sedang ditangani', 'dikerjakan', 'berjalan'],
  WAITING: ['waiting', 'menunggu part', 'tertahan', 'ditunda'],
  PENDING_VALIDATION: ['menunggu validasi', 'pending validation', 'validasi', 'eskalasi', 'antrean validasi'],
  COMPLETED: ['completed', 'selesai', 'tuntas', 'closed'],
  CANCELLED: ['cancelled', 'dibatalkan', 'batal'],
} as const;

export const KATA_PRIORITAS = {
  CRITICAL: ['critical', 'kritis', 'paling gawat', 'darurat'],
  HIGH: ['high', 'tinggi', 'prioritas tinggi'],
  MEDIUM: ['medium', 'sedang'],
  LOW: ['low', 'rendah'],
} as const;

export const KATA_OVERDUE = ['overdue', 'terlambat', 'telat', 'lewat tempo', 'lewat target', 'melewati target', 'kelewat', 'past due'];
export const KATA_BANTUAN = ['bantuan', 'apa saja yang bisa', 'bisa apa', 'kamu bisa apa', 'fitur', 'cara pakai', 'contoh pertanyaan'];
export const KATA_DEFINISI = ['definisi', 'rumus', 'arti', 'maksud', 'dihitung bagaimana', 'cara hitung', 'apa itu'];
export const KATA_MILIK_SAYA = ['saya', 'saya sendiri', 'punya saya', 'milik saya', 'untuk saya', 'menunggu saya'];
export const KATA_IMPROVEMENT = ['improvement', 'perbaikan berkelanjutan', 'usulan'];

/** Teks dinormalkan + diberi spasi penjaga, siap dicocokkan `cocok()`. */
export function normalkan(teks: string): string {
  return ` ${teks
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s/-]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

/** Kata utuh, bukan substring: " po " cocok, "pos" tidak. */
export const cocok = (teksNormal: string, kata: string): boolean => teksNormal.includes(` ${kata} `);

export const cocokSalahSatu = (teksNormal: string, kata: readonly string[]): boolean => kata.some((k) => cocok(teksNormal, k));

/** Jumlah kata dalam daftar yang muncul; dipakai untuk menilai keyakinan. */
export const hitungCocok = (teksNormal: string, kata: readonly string[]): number =>
  kata.reduce((n, k) => n + (cocok(teksNormal, k) ? 1 : 0), 0);
