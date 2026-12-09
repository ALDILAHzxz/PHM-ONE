/**
 * Basis pengetahuan "cara pakai" Bheesa.
 *
 * Isinya diambil dari halaman Bantuan & SOP (`/bantuan`) dan dari matriks izin
 * yang sama dengan yang menjaga rutenya — bukan dikarang di sini. Bila SOP
 * berubah, berkas ini ikut diperbarui dan uji `bheesa-panduan` menjaga agar
 * setiap entri tetap bisa ditemukan.
 *
 * Kenapa terpisah dari jalur data: pertanyaan "bagaimana cara membuat DPR?"
 * tidak boleh dijawab dengan ANGKA DPR. Sebelum berkas ini ada, kata "DPR" di
 * kalimat itu memenangkan pemilihan domain dan Bheesa menjawabnya dengan
 * ringkasan data — jawaban yang kelihatan benar tetapi tidak menjawab apa pun.
 *
 * Fungsi di sini murni: tidak membaca data, tidak `server-only`, dan bisa diuji
 * tanpa menyiapkan basis data.
 */
import type { Role } from '../types';

export interface Panduan {
  kunci: string;
  judul: string;
  /** Kata/frasa pemicu, sudah dalam bentuk ternormalkan (huruf kecil). */
  kata: readonly string[];
  paragraf: readonly string[];
  /** Tautan internal terkait; hanya path, tidak pernah tautan keluar. */
  tautan?: readonly { label: string; url: string }[];
}

/** Role yang boleh memvalidasi; dipakai jawaban "hak akses". */
const RINGKAS_AKSES: Record<Role, string> = {
  KARYAWAN:
    'Karyawan/Operator membuat DPR, menangani laporan yang menugaskannya sebagai PIC, dan melihat laporan yang melibatkan dirinya atau departemennya.',
  LEADER:
    'Leader melihat seluruh laporan departemennya, menangani laporan yang ditujukan ke departemennya, dan bisa mengubah laporan yang sudah berjalan.',
  KADEPT:
    'Kepala Departemen memvalidasi atau menolak laporan yang diajukan selesai oleh PIC departemennya, selain semua yang bisa dilakukan Leader.',
  PIMPINAN:
    'Pimpinan melihat seluruh departemen, membuka Analysis dan MPR, serta memvalidasi laporan yang tidak boleh divalidasi pembuatnya sendiri.',
  ADMIN: 'Administrator mengelola pengguna, master data, dan pengaturan sistem, serta melihat seluruh departemen.',
};

export const PANDUAN: readonly Panduan[] = [
  {
    kunci: 'buat-dpr',
    judul: 'Membuat DPR baru',
    kata: ['cara buat dpr', 'cara membuat dpr', 'buat laporan baru', 'bikin dpr', 'new problem', 'lapor masalah', 'cara lapor', 'membuat laporan'],
    paragraf: [
      'Tekan New Problem di menu kiri (atau tombol ＋ di bar bawah pada ponsel), lalu isi empat bagian formulirnya.',
      'Informasi Dasar: isi tanggal dan jam KEJADIAN, bukan waktu Anda mengetik. Department terisi otomatis dari profil Anda. Pilih Line/Area lalu mesinnya.',
      'Detail Masalah: tulis apa yang terjadi, di mana, dan sejak kapan. "Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00, 20 part tertunda" jauh lebih berguna daripada "mesin rusak, tolong dicek".',
      'Penanganan & PIC: isi target selesai yang masuk akal dan pilih PIC Department. Nama PIC boleh dikosongkan bila belum tahu.',
      'Bukti: ambil Foto Before yang jelas. Untuk priority CRITICAL, Foto Before wajib.',
      'Buatlah laporan begitu masalah ditemukan — jangan menunggu akhir shift. Ide perbaikan dicatat dengan Jenis Laporan Improvement.',
    ],
    tautan: [
      { label: 'Buat DPR baru', url: '/reports/new' },
      { label: 'Bantuan & SOP lengkap', url: '/bantuan' },
    ],
  },
  {
    kunci: 'status',
    judul: 'Arti setiap status',
    kata: [
      'arti status', 'status apa saja', 'maksud status', 'daftar status', 'arti open', 'arti on progress',
      'arti waiting', 'arti completed', 'arti cancelled', 'menunggu validasi', 'pending validation',
    ],
    paragraf: [
      'OPEN — laporan baru, belum mulai dikerjakan.',
      'ON PROGRESS — sedang dikerjakan PIC.',
      'WAITING — sudah dikerjakan tetapi tertahan: menunggu part, persetujuan, atau jadwal mesin.',
      'MENUNGGU VALIDASI — PIC sudah menekan Ajukan Selesai; Kepala Departemen belum memeriksa. Belum boleh dihitung sebagai selesai.',
      'COMPLETED — sudah diperiksa dan divalidasi Kepala Departemen.',
      'CANCELLED — dibatalkan, tidak dilanjutkan.',
      'OVERDUE bukan status, melainkan tanda tambahan. Lihat pertanyaan "apa arti OVERDUE".',
    ],
    tautan: [{ label: 'Daftar Problem Report', url: '/reports' }],
  },
  {
    kunci: 'overdue',
    judul: 'Arti OVERDUE',
    // 'status overdue' sengaja lebih panjang dari 'arti status' di entri status:
    // pemicu terpanjang yang menang, jadi "apa arti status OVERDUE?" mendarat
    // di sini, bukan di daftar seluruh status.
    kata: ['arti overdue', 'maksud overdue', 'apa itu overdue', 'kenapa overdue', 'overdue artinya', 'status overdue'],
    paragraf: [
      'OVERDUE berarti tanggal target selesai sudah lewat dan laporannya belum selesai.',
      'OVERDUE adalah TANDA TAMBAHAN, bukan status. Satu laporan bisa berstatus OPEN sekaligus overdue.',
      'Karena itu angka OVERDUE di dashboard beririsan dengan angka status di sebelahnya — jangan dijumlahkan dengan OPEN, ON PROGRESS, dan seterusnya.',
    ],
    tautan: [{ label: 'Dashboard', url: '/dashboard' }],
  },
  {
    kunci: 'validasi',
    judul: 'Alur validasi',
    kata: ['alur validasi', 'proses validasi', 'cara validasi', 'siapa yang validasi', 'validasi laporan bagaimana', 'cara menolak laporan', 'alur persetujuan'],
    paragraf: [
      'PIC menekan Mulai Tangani, lalu mengisi root cause, tindakan, tanggal selesai, dan minimal satu Foto After, lalu menekan Ajukan Selesai.',
      'Status laporan berubah menjadi MENUNGGU VALIDASI.',
      'Kepala Departemen dari departemen PIC memeriksa, lalu menekan Validasi (status menjadi COMPLETED) atau Tolak disertai alasan (kembali ke ON PROGRESS dengan tanda DITOLAK KADEPT).',
      'Tidak ada yang bisa memvalidasi laporannya sendiri. Laporan seperti itu divalidasi Pimpinan — itu yang menjaga angka MPR tetap adil.',
    ],
    tautan: [{ label: 'Antrean validasi', url: '/validasi' }],
  },
  {
    kunci: 'tangani',
    judul: 'Menangani laporan sebagai PIC',
    kata: ['cara menangani', 'mulai tangani', 'tandai menunggu', 'ajukan selesai', 'cara mengerjakan laporan', 'cara menutup laporan'],
    paragraf: [
      'Buka laporannya, lalu tekan Mulai Tangani — statusnya menjadi ON PROGRESS.',
      'Bila harus menunggu part atau vendor, tekan Tandai Menunggu dan tulis alasannya.',
      'Setelah selesai, isi root cause, tindakan perbaikan, tanggal selesai, dan unggah minimal satu Foto After, lalu tekan Ajukan Selesai.',
      'Anda tidak bisa menutup laporan sendiri: setiap penyelesaian wajib divalidasi Kepala Departemen PIC.',
    ],
    tautan: [{ label: 'My Problem', url: '/my-problem' }],
  },
  {
    kunci: 'ubah',
    judul: 'Mengubah laporan yang sudah dibuat',
    kata: ['cara ubah laporan', 'edit laporan', 'laporan saya salah', 'cara mengubah dpr', 'salah isi laporan', 'cara koreksi laporan'],
    paragraf: [
      'Selama laporan masih OPEN: buka laporannya, tekan tombol ⋯ lalu Ubah Laporan.',
      'Setelah laporan mulai ditangani, perubahan dilakukan lewat Leader atau Kepala Departemen.',
    ],
    tautan: [{ label: 'Problem Report', url: '/reports' }],
  },
  {
    kunci: 'prioritas',
    judul: 'Memilih priority',
    kata: ['pilih priority', 'arti priority', 'arti prioritas', 'kapan critical', 'maksud critical', 'beda high dan medium'],
    paragraf: [
      'CRITICAL — ada risiko keselamatan, lini berhenti, atau part cacat sudah/hampir sampai ke pelanggan. Foto Before wajib.',
      'HIGH — mengganggu target hari ini.',
      'MEDIUM — masih bisa ditangani sesuai jadwal.',
      'LOW — tidak mendesak.',
    ],
    tautan: [{ label: 'Bantuan & SOP', url: '/bantuan' }],
  },
  {
    kunci: 'ekspor',
    judul: 'Mengekspor data ke Excel',
    kata: ['cara ekspor', 'cara export', 'unduh excel', 'download excel', 'export excel', 'simpan ke excel', 'ekspor data', 'cara unduh data', 'xlsx'],
    paragraf: [
      'Tekan tombol Export Excel di kanan atas halamannya. Tombol itu ada di Dashboard, Problem Report, MPR, Analysis, Purchase Order, dan Audit Log.',
      'Berkas yang terunduh MENGIKUTI filter yang sedang aktif — periode, departemen, status, prioritas, dan kata pencarian. Jadi saring dulu, baru ekspor.',
      'Nama berkasnya memuat halaman dan tanggal, misalnya PHM-ONE_Dashboard_2026-12-09.xlsx.',
    ],
    tautan: [
      { label: 'Dashboard', url: '/dashboard' },
      { label: 'Problem Report', url: '/reports' },
    ],
  },
  {
    kunci: 'sandi',
    judul: 'Mengganti kata sandi',
    kata: ['ganti sandi', 'ganti kata sandi', 'ubah password', 'ganti password', 'lupa sandi', 'lupa kata sandi', 'reset password', 'ubah kata sandi'],
    paragraf: [
      'Tekan avatar Anda di kanan atas, lalu Ganti kata sandi pada panel profil yang terbuka.',
      'Anda perlu memasukkan kata sandi lama satu kali, lalu kata sandi baru dua kali.',
      'Bila kata sandi Anda lupa dan tidak bisa masuk sama sekali, hubungi Admin sistem departemen Anda untuk mengatur ulang — Bheesa tidak bisa mengaturnya.',
    ],
    tautan: [{ label: 'Ganti kata sandi', url: '/ganti-sandi' }],
  },
  {
    kunci: 'menu',
    judul: 'Letak menu',
    kata: ['di mana menu', 'letak menu', 'dimana halaman', 'cara buka halaman', 'navigasi', 'menu ada di mana', 'di mana saya temukan'],
    paragraf: [
      'Semua modul ada di menu kiri: Dashboard, MPR, Problem Report, Laporan Jarwo, Bheesa, New Problem, My Problem, Validasi, Analysis, dan Bantuan & Tur.',
      'Di ponsel, lima menu tersering ada di bar bawah; sisanya di tombol Menu paling kanan.',
      'Menu yang tidak Anda lihat berarti memang di luar akses role Anda — bukan hilang.',
    ],
    tautan: [{ label: 'Dashboard', url: '/dashboard' }],
  },
  {
    kunci: 'akses',
    judul: 'Hak akses per role',
    kata: ['hak akses', 'siapa yang bisa', 'role apa saja', 'kewenangan role', 'akses karyawan', 'akses leader', 'akses kadept', 'akses pimpinan', 'akses admin', 'beda role'],
    paragraf: [
      RINGKAS_AKSES.KARYAWAN,
      RINGKAS_AKSES.LEADER,
      RINGKAS_AKSES.KADEPT,
      RINGKAS_AKSES.PIMPINAN,
      RINGKAS_AKSES.ADMIN,
      'Saya sendiri tidak punya izin terpisah: saya hanya melihat apa yang boleh Anda lihat di halaman modulnya.',
    ],
    tautan: [{ label: 'Bantuan & SOP', url: '/bantuan' }],
  },
  {
    kunci: 'lingkup',
    judul: 'Kenapa laporan departemen lain tidak terlihat',
    kata: ['tidak melihat laporan departemen lain', 'kenapa tidak bisa lihat', 'laporan departemen lain', 'kenapa datanya sedikit', 'kenapa kosong'],
    paragraf: [
      'Anda melihat laporan sesuai peran dan departemen yang ditetapkan Admin.',
      'Karyawan melihat laporan yang melibatkan dirinya; Leader dan Kepala Departemen melihat departemennya; Pimpinan dan Admin melihat seluruh departemen.',
      'Angka yang saya sebutkan selalu mengikuti lingkup itu, dan lingkupnya saya cantumkan di panel Konteks jawaban.',
    ],
  },
  {
    kunci: 'mpr',
    judul: 'Apa itu MPR',
    kata: ['apa itu mpr', 'mpr itu apa', 'kepanjangan mpr', 'fungsi mpr'],
    paragraf: [
      'MPR (Monthly Problem Report) adalah rekap bulanan: berapa problem masuk, berapa selesai tervalidasi, berapa masih terbuka, beserta median waktu tanggap dan waktu penyelesaian.',
      'MPR juga memuat podium juara bulan ini dan peringkat departemen. Yang dihitung hanya problem yang SUDAH divalidasi, supaya peringkatnya adil.',
    ],
    tautan: [{ label: 'Buka MPR', url: '/mpr' }],
  },
  {
    kunci: 'jarwo',
    judul: 'Apa itu Laporan Jarwo',
    kata: ['apa itu jarwo', 'jarwo itu apa', 'laporan jarwo apa', 'fungsi jarwo'],
    paragraf: [
      'Laporan Jarwo adalah laporan yang masuk dari jalur Jarwo dan menunggu dipetakan ke departemen yang tepat.',
      'Setelah dipetakan, laporan itu bisa diangkat menjadi DPR sehingga masuk ke alur penanganan dan validasi yang biasa.',
      'Saya bisa merangkum isinya, tetapi saya tidak bisa memetakan atau membuat DPR — itu aksi menulis.',
    ],
    tautan: [{ label: 'Laporan Jarwo', url: '/jarwo' }],
  },
];

/** Kata yang menandakan pertanyaan "cara pakai", bukan permintaan angka. */
export const KATA_PANDUAN: readonly string[] = [
  'bagaimana cara', 'gimana cara', 'cara ', 'bagaimana ', 'gimana ', 'apa arti', 'arti ', 'apa itu', 'apa maksud',
  'maksudnya', 'di mana', 'dimana', 'letak ', 'kenapa ', 'kepanjangan', 'hak akses', 'siapa yang',
  'langkah', 'tutorial', 'panduan', 'sop',
];

/** Entri panduan dengan pemicu paling spesifik yang cocok, atau null. */
export function cariPanduan(teks: string): Panduan | null {
  let terbaik: { p: Panduan; skor: number } | null = null;
  for (const p of PANDUAN)
    for (const k of p.kata)
      // Pemicu terpanjang menang: "arti overdue" harus mengalahkan "arti ".
      if (teks.includes(k) && (!terbaik || k.length > terbaik.skor)) terbaik = { p, skor: k.length };
  return terbaik?.p ?? null;
}

/** Tiga panduan terdekat, untuk saran saat pertanyaan tidak dikenali. */
export function panduanTerdekat(teks: string, n = 3): Panduan[] {
  const kata = teks.split(/\s+/).filter((w) => w.length > 3);
  const skor = PANDUAN.map((p) => ({
    p,
    n: kata.reduce((a, w) => a + (p.kata.some((k) => k.includes(w)) || p.judul.toLowerCase().includes(w) ? 1 : 0), 0),
  }));
  const cocok = skor.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  // Tanpa kecocokan sama sekali, tawarkan yang paling sering dibutuhkan.
  const bawaan = PANDUAN.filter((p) => ['buat-dpr', 'status', 'ekspor'].includes(p.kunci));
  return (cocok.length ? cocok.map((x) => x.p) : bawaan).slice(0, n);
}
