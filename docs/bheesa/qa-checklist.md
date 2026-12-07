# Daftar periksa QA Bheesa

Gerbang otomatis ada di `tests/unit/bheesa-*.test.ts` dan
`tests/e2e/bheesa.spec.ts`. Daftar di bawah untuk pemeriksaan manual sebelum
demo, terutama hal yang bergantung pada perangkat sungguhan.

## Perintah gerbang

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test tests/e2e/bheesa.spec.ts
```

## Tombol apung dan panel

- [ ] Tombol apung tampil di Dashboard, MPR, Problem Report, Laporan Jarwo,
      Analysis, Purchase Order, dan Admin.
- [ ] Tidak tampil di `/masuk`, `/ganti-sandi`, dan `/bheesa`.
- [ ] Posisinya tidak bergeser saat halaman digulir maupun saat pindah menu.
- [ ] Di ponsel, tombol berada di atas menu bawah dan di dalam area aman
      (periksa pada perangkat dengan notch, bukan hanya emulator).
- [ ] Panel dibuka dengan Ctrl/⌘+J dan ditutup dengan tombol yang sama.
- [ ] `Esc` menutup panel dan fokus kembali ke tombol apung.
- [ ] Di desktop, halaman di belakang panel masih bisa diklik dan digulir.
- [ ] Di ponsel, panel menutup penuh, gulir badan terkunci, dan Tab tidak keluar
      dari panel.
- [ ] Dialog Proto (mis. konfirmasi keluar) tetap tampil di atas panel.
- [ ] Panel tetap terbuka ketika pengguna berpindah halaman.

## Composer

- [ ] Tombol kirim mati saat kotak kosong atau hanya berisi spasi.
- [ ] Enter mengirim; Shift+Enter membuat baris baru.
- [ ] Papan ketik prediktif di ponsel tidak mengirim pertanyaan setengah jadi.
- [ ] Mengetik `/` memunculkan menu; ↑/↓ berpindah, Enter/Tab memilih, Esc tutup.
- [ ] Menu perintah tidak menampilkan domain yang pengguna tidak berhak lihat
      (cek dengan akun Karyawan: tidak ada `/analysis` dan `/po`).
- [ ] Saat menunggu jawaban, tombol kirim berganti menjadi Berhenti dan benar-
      benar membatalkan permintaan.
- [ ] Mode offline: banner tampil dan composer mati.

## Isi jawaban

- [ ] Setiap jawaban berangka menampilkan periode dengan tanggal eksplisit,
      lingkup, sumber, waktu pengambilan WIB, dan lencana DEMO.
- [ ] "Definisi metrik" bisa dibuka dan memuat rumus serta lokasi hitungnya.
- [ ] Angka pada jawaban **sama** dengan angka di halaman modul pada filter yang
      sama. Periksa minimal: total DPR, overdue, menunggu validasi, total PO,
      total laporan Jarwo.
- [ ] Overdue dinyatakan sebagai dimensi terpisah, tidak dijumlahkan ke status.
- [ ] Setiap grafik punya uraian teks di bawahnya.
- [ ] Tautan "Lihat semua" membuka halaman modul dengan filter yang sama.
- [ ] Kartu KPI menautkan ke daftar yang sesuai.

## Kejujuran jawaban

- [ ] "siapa karyawan terbaik" menanyakan ukurannya lebih dulu.
- [ ] "item rusak" menanyakan artinya lebih dulu.
- [ ] "penjualan", "OEE", "2HK", "PPM", "delivery" dijawab belum tersedia tanpa
      satu pun angka.
- [ ] "nilai PO" dijawab belum tersedia bagi yang berhak atas PO, dan ditolak
      bagi yang tidak berhak.
- [ ] Nomor DPR di luar lingkup dijawab sama dengan nomor yang tidak ada.
- [ ] Pesan penolakan tidak memuat jumlah baris atau angka apa pun.

## Per role

Ulangi tiga pertanyaan inti (ringkas problem, ringkas MPR, PO per status) dengan:

- [ ] Karyawan — hanya laporan yang melibatkan dirinya; tanpa Analysis dan PO.
- [ ] Leader dan Kepala Departemen — lingkup departemen.
- [ ] Leader Purchasing — PO terbuka.
- [ ] Pimpinan dan Admin — lintas departemen.
- [ ] Akun yang wajib ganti sandi dan akun nonaktif — tidak bisa memakai Bheesa.

## Yang tidak boleh terjadi

- [ ] Memakai Bheesa tidak mengubah satu pun record: bandingkan daftar DPR,
      notifikasi, dan audit log sebelum dan sesudah sesi tanya-jawab.
- [ ] Tidak ada permintaan jaringan ke domain Jarwo eksternal (periksa tab
      Network, bukan hanya uji otomatis).
- [ ] Riwayat satu pengguna tidak pernah terlihat oleh pengguna lain di peramban
      yang sama (keluar, masuk sebagai akun lain, periksa riwayat kosong).
- [ ] Payload `/api/bheesa` tidak memuat `price`, isi surel PO, maupun URL media.
