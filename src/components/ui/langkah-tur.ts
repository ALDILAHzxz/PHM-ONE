import type { Role } from '@/lib/types';

export interface Langkah {
  judul: string;
  /** Maksimal 2 kalimat. */
  isi: string;
  /** Nama data-tour; beberapa dipisah koma (yang pertama terlihat dipakai). */
  target?: string;
  path?: string;
}

const UMUM: Langkah[] = [
  { judul: 'Selamat datang di DPR-MPR', isi: 'DPR adalah laporan masalah harian, MPR adalah rangkuman bulanannya. Tur ini memandu Anda sebentar.', path: '/dashboard' },
  { judul: 'Menu utama', isi: 'Semua halaman Anda ada di sini, sesuai peran Anda. Menu lain ada di tombol Menu bila memakai HP.', target: 'menu', path: '/dashboard' },
  { judul: 'Cari dan filter', isi: 'Ketik nomor, deskripsi, atau nama PIC, lalu saring dengan tombol Filter. Pilihan Anda tetap tersimpan saat kembali dari detail.', target: 'cari-filter', path: '/dashboard' },
  { judul: 'Notifikasi', isi: 'Anda hanya menerima kabar yang terkait dengan Anda. Setiap notifikasi menyebut alasan Anda menerimanya.', target: 'notifikasi', path: '/dashboard' },
  { judul: 'Tanya Bheesa', isi: 'Tombol bulat di kanan bawah merangkum data sesuai akses Anda, lengkap dengan periode dan sumbernya. Bheesa hanya membaca, tidak mengubah apa pun.', target: 'bheesa', path: '/dashboard' },
];

const KHUSUS: Record<Role, Langkah[]> = {
  KARYAWAN: [
    { judul: 'Buat laporan', isi: 'Tekan New Problem begitu menemukan masalah. Tidak perlu menunggu.', target: 'new-problem', path: '/dashboard' },
    { judul: 'Bagian wajib', isi: 'Kolom bertanda (wajib) harus diisi. Bila tombol simpan belum aktif, alasannya tertulis di bawahnya.', target: 'form-wajib', path: '/reports/new' },
    { judul: 'My Problem', isi: 'Lihat laporan Anda di My Problem. Tab "Ditugaskan ke Saya" berisi laporan yang harus Anda tangani.', target: 'tab-my-problem', path: '/my-problem' },
  ],
  LEADER: [
    { judul: 'New Problem dan lapor atas nama tim', isi: 'Anda bisa membuat laporan sendiri atau atas nama anggota tim. Pilih pada bagian "Dilaporkan oleh".', target: 'lapor-atas-nama,form-wajib', path: '/reports/new' },
    { judul: 'Mulai tangani dan Ajukan Selesai', isi: 'Buka laporan dengan departemen Anda sebagai PIC, tekan Mulai Tangani. Setelah selesai, tekan Ajukan Selesai agar Kadept memvalidasi.', target: 'tab-my-problem', path: '/my-problem' },
    { judul: 'Foto After wajib', isi: 'Sebelum mengajukan, isi root cause, tindakan, tanggal selesai, dan minimal 1 Foto After.', target: 'tab-my-problem,my-problem,menu', path: '/my-problem' },
  ],
  KADEPT: [
    { judul: 'Menunggu validasi', isi: 'Angka merah menunjukkan penyelesaian yang menunggu validasi Anda.', target: 'kartu-validasi,validasi', path: '/dashboard' },
    { judul: 'Validasi atau Tolak', isi: 'Periksa foto, root cause, dan tindakan. Bila ditolak, alasan wajib diisi dan laporan kembali ke PIC.', target: 'antrean,validasi-konten,validasi', path: '/validasi' },
    { judul: 'Laporan sendiri', isi: 'Laporan yang Anda buat atau tangani tidak bisa Anda validasi sendiri. Laporan itu otomatis masuk antrean Pimpinan.', target: 'antrean,validasi-konten,validasi', path: '/validasi' },
  ],
  PIMPINAN: [
    { judul: 'Semua departemen', isi: 'Pakai Filter untuk memilih departemen. Tekan angka atau batang grafik untuk melihat laporannya.', target: 'cari-filter', path: '/dashboard' },
    { judul: 'MPR dan The Best Performance', isi: 'Peringkat hanya menghitung penyelesaian yang divalidasi orang lain.', target: 'terbaik', path: '/mpr' },
    { judul: 'Validasi Eskalasi', isi: 'Berisi laporan tanpa validator sah atau menunggu lebih dari 3 hari kerja.', target: 'antrean,validasi-konten,validasi', path: '/validasi' },
  ],
  ADMIN: [
    { judul: 'Master data', isi: 'Kelola department, section, line/area, mesin, dan kategori.', target: 'admin-master,admin,menu-lainnya', path: '/admin/master' },
    { judul: 'Pengguna, role, departemen', isi: 'Role dan departemen hanya bisa diubah di sini, bukan oleh pengguna sendiri.', target: 'admin-pengguna,cari-filter,admin,menu-lainnya', path: '/admin/pengguna' },
    { judul: 'Audit log', isi: 'Semua perubahan penting tercatat: siapa, kapan, dan nilai lama ke baru.', target: 'cari-filter,admin,menu-lainnya', path: '/admin/audit' },
  ],
};

export const langkahTur = (role: Role): Langkah[] => [...UMUM, ...KHUSUS[role]];
