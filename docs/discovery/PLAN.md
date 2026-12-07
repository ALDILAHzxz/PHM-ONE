# Rencana implementasi Bheesa di PHM One Proto

Rencana Fase 0, 5 Desember 2026 WIB. Acuannya [spesifikasi v1.1, terutama §5–§9](../../SPEC_ASISTEN_ANALITIK_PHM.md) dan [hasil audit kode di main](AUDIT.md). Commit `adf29e8` sudah menyediakan adapter, tipe hasil, katalog metrik, periode dan fixture percobaan. Penomoran fase di bawah mengikuti spesifikasi sekarang. Lokasi yang disebut **usulan** belum tersedia di branch yang diaudit.

## Keputusan sebelum Fase 1

| Keputusan pemilik | Usulan untuk demo pertama |
|---|---|
| Persetujuan cakupan | Satu halaman internal `/bheesa`, entri “Bheesa” di menu, tombol “Tanya Bheesa” di dashboard. Mulai dengan ringkasan DPR sintetis yang dapat dicocokkan langsung dengan layar Proto. |
| Lingkungan dan hak lihat | Pilih lingkungan demo yang sudah berisi seed Proto dan terisolasi dari produksi. Gunakan sesi aktif. Sajikan jumlah dan tautan DPR dalam lingkup pengguna. Konfirmasi pemilik data dan hak menampilkan nama, bukti, customer, vendor, qty serta nilai sebelum membuka kolom tambahan. |
| Riwayat dan privasi | Fase 1 menyimpan percakapan sementara di memori tab untuk sesi aktif. Untuk Fase 2, putuskan isi yang boleh disimpan, hak hapus, retensi dan batas entri. Nilai 30 hari dan 50 entri di `asisten/config.ts` adalah usulan lama. |
| Metrik dan akses Jarwo | Tetapkan penanggung jawab rumus, perbedaan angka dan cakupan inbox internal. Minta pemilik mengidentifikasi status deployment Jarwo serta kontrak sumber resmi jika diketahui. Integrasi dan simulasi tambahan memerlukan persetujuan tersendiri di Fase 3. |

## Gerbang kerja setiap fase

Kerjakan tepat satu fase per giliran setelah persetujuan. Setiap fase menghasilkan satu commit kecil yang dapat diperiksa. Sesudah edit terakhir, jalankan keempat perintah secara terpisah dari root, catat keluaran dan kode keluar masing-masing, termasuk kegagalan atau alasan dilewati. Tambahkan uji Playwright terarah bila fase menyentuh UI. Gunakan lingkungan uji sintetis terisolasi. Di setiap tanda **[BERHENTI]**, laporkan hasil dan tunggu konfirmasi sebelum berpindah fase.

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

## Fase 1 · Chat dalam Proto dan adapter demo terbatas

**Target yang ada.** Gunakan `src/components/layout/menu.ts`, `Shell.tsx`, `src/app/(app)/dashboard/page.tsx`, layout grup aplikasi, `src/lib/auth/{session,routes,permissions}.ts`, lapisan baca di `src/lib/data/store/`, `src/lib/asisten/{config,amplop,periode}.ts`, serta komponen kartu, dialog, grafik dan status di `src/components/ui/`. Gunakan token `src/app/globals.css` dan konfigurasi Tailwind aktif.

**Target usulan.** `src/app/(app)/bheesa/page.tsx`, `src/app/api/bheesa/route.ts`, `src/components/asisten/`, dan modul resolver intent, registri baca, adapter demo Proto serta renderer templat di `src/lib/asisten/`. Akses tool melewati satu registri sejak demo pertama. Validasi pertanyaan, periode dan enum melalui Zod di server. Identitas, departemen dan izin diambil dari sesi. Abaikan permintaan identitas dari klien. Renderer bekerja tanpa penyedia model.

1. Pisahkan jalur pemeriksaan identitas baca-saja di `getUser`/`requireUser` dari pemeriksaan overdue harian. Pertahankan verifikasi akun, versi sesi, kewajiban ganti sandi dan perilaku rute lama. Terapkan juga pada layout, permintaan awal halaman, prefetch tautan dan pembaruan ringkasan dari Shell saat Bheesa terbuka. Baca snapshot yang sudah diinisialisasi. Jika store kosong atau sumber demo tidak terkonfigurasi secara eksplisit, tampilkan status belum tersedia. Kunjungan atau chat tidak boleh memicu seed, notifikasi, penulisan metadata domain atau pengiriman pesan.
2. Pakai subset seed DPR yang sudah ada pada sumber demo dan filter halaman sumber. Validasi setiap tautan terhadap record yang berhak dibuka pengguna. Tampilkan label DEMO pada halaman dan jawaban. Di lingkungan produksi atau mode yang tidak dikenali, blokir adapter demo di server. Keluarkan `sumber/jarwo-gaya/` dari jalur impor dan registri yang bisa dipanggil. Jangan mengambil data dari situs luar.
3. Di desktop, letakkan riwayat di kiri, percakapan di tengah, dan rincian sumber serta filter di panel yang bisa dibuka. Pada ponsel, sediakan chat satu kolom dengan drawer riwayat dan konteks. Composer tetap terjangkau di atas navigasi bawah. Enter mengirim, Shift+Enter membuat baris baru. Tampilkan periode WIB dengan tanggal awal/akhir, lingkup, asal angka, waktu sumber atau keterangan bila belum diketahui, rumus dan tautan. Sediakan kondisi awal, memuat, kosong, klarifikasi, ditolak, belum tersedia, parsial, usang dan gagal.
4. Tambahkan “Percakapan baru” dan label “Riwayat tab ini” sampai persistensi Fase 2 tersedia. Kosongkan state saat sesi, akun, mode atau lingkup berubah. Chip mengikuti kapabilitas server. “Karyawan terbaik” meminta kriteria, termasuk kecepatan respons. “Item rusak” meminta arti. Penjualan, OEE dan 2HK selalu menjawab belum tersedia. Seluruh data simulasi Jarwo tambahan tetap di luar fase ini.

**Kriteria uji.** Usulan `tests/unit/bheesa-demo.test.ts` dan `tests/e2e/bheesa.spec.ts`. Buka dari menu desktop, menu ponsel dan dashboard. Periksa fokus keyboard, composer dengan keyboard ponsel, riwayat sementara dan setiap kondisi UI. Cocokkan DPR yang ditautkan dengan record sumber berdasarkan ID internal. Ulangi sebagai pengguna lain, tamu, sesi dicabut, dan akun yang wajib mengganti sandi. Sahkan ketiadaan data demo di produksi, termasuk mode kosong/salah. Pada store terisolasi, bandingkan revisi dan isi data domain serta notifikasi sebelum/sesudah prefetch, pembukaan, pengiriman, penantian polling dan pergantian hari melewati pukul 07.00 WIB. Uji alur lama masih menghasilkan notifikasi harian sebagaimana sebelumnya.

**[BERHENTI]** Demonstrasikan tanya-jawab DPR dengan sesi Proto dan hasil empat gerbang mutu. Minta keputusan akhir tentang persistensi, matriks kolom dan pemilik definisi sebelum Fase 2.

## Fase 2 · Lima sumber Proto dan riwayat persisten

**Target yang ada.** `src/lib/asisten/sumber/proto.ts`, `katalog-metrik.ts`, `src/lib/data/repositories/{dashboard,reports,mpr,jarwo,po}.ts`, `src/lib/{analysis,mpr/index}.ts`, `src/lib/auth/permissions.ts` serta `src/lib/data/store/{driver,memory,kv,index}.ts`. Pertahankan halaman operasional sebagai pembanding. **Target usulan** meliputi tool per domain di `src/lib/asisten/tools/`, layanan riwayat khusus `src/lib/asisten/riwayat.ts` dan handler riwayat di `src/app/api/bheesa/riwayat/`.

| Sumber | Syarat sambungan dan uji kesetaraan |
|---|---|
| Dashboard dan DPR | Samakan periode, status, arsip dan jendela tren dengan layar tujuan. Dashboard dan daftar aktif mengecualikan arsip. Tampilkan overdue sebagai dimensi tersendiri. Resolusi nomor memakai `cariLaporan`, periksa `report.view`, lalu tautkan `/reports/${r.id}`. Uji nomor, ID, tidak ditemukan dan di luar lingkup. |
| Analysis | Periksa `analysis.view` sebelum agregasi. Samakan tanggal, arsip, completion tervalidasi dan pengelompokan. Bedakan jumlah record yang memenuhi kriteria mesin/deskripsi dari frekuensi kategori. Verifikasi ambang, urutan, definisi dan DPR pendukung. |
| MPR | Pertahankan akses sesi dan lingkup DPR pada halaman MPR. Validasi bulan, dasar tanggal masuk/selesai, validator independen, sampel minimal dan tie-break aktual. Ranking memerlukan metrik eksplisit, izin kolom identitas dan definisi yang dikonfirmasi. |
| Inbox Jarwo di Proto | Terapkan kebijakan baris dan kolom yang disepakati sebelum menghitung sebaran. Uji mapped, unmapped, severity dan arsip, termasuk hasil di atas 500 record. Tautkan nomor JRW ke daftar tersaring serta DPR yang dapat dilihat. |
| PO | Periksa `po.view`, pilih kolom vendor/qty/deadline yang diizinkan, saring vendor secara tepat. Pisahkan tanggal pembuatan dan tenggat. Hitung semua hasil sebelum paginasi. Uji tautan PO dan filter DPR terkait termasuk metadata saat akses ditolak. |

**Kontrak dan operasi.** Hasil membedakan filter diminta dari filter efektif. Berikan cap waktu sumber terpisah dari waktu pengambilan, versi definisi, satuan, pembilang/penyebut bila relevan, tautan record dan daftar tersaring. Bawa total serta halaman berikutnya. Uji rentang tanggal sah, batas periode/halaman, timeout dan pembatasan laju lintas instance per pengguna/lingkungan. Jangan menyajikan agregat terpotong sebagai lengkap. Gunakan respons privat tanpa cache bersama. Catat metadata audit teknis minimal seperti tool, kode hasil, durasi dan versi metrik. Singkirkan prompt, isi record, bukti dan rahasia dari log. Deskripsi serta catatan diperlakukan sebagai data. Jika renderer model diaktifkan kemudian, konfigurasikan hanya di server, kirim proyeksi terotorisasi dan kembalikan templat bila keluaran tidak sesuai hasil tool.

**Riwayat.** Gunakan antarmuka penyimpanan khusus pada backend driver yang sama. Simpan di luar koleksi snapshot dan revisi domain. Redis memakai namespace deployment, mode data, ID pengguna tervalidasi, versi kebijakan/lingkup dan ID percakapan. Terapkan kedaluwarsa terhadap tiap entri dan indeksnya, pembatasan jumlah dan ukuran, penambahan atomik/idempoten serta penghapusan milik sendiri. Driver memori mengikuti batas dan tenggat yang sama untuk pengujian lokal. Produksi yang memerlukan persistensi wajib memiliki penyimpanan yang dikonfigurasi. Data yang disimpan mengikuti kebijakan pemilik. Utamakan intent dan referensi minimum. Periksa ulang izin serta sumber saat membuka ulang, termasuk setelah pergantian PIC, role, departemen atau flag PO. Tahan judul, hasil lama maupun tautan jika hak akses menyempit.

**Kriteria uji.** Perluas `tests/unit/asisten-data.test.ts`, tambah uji registri, riwayat, API dan E2E. Bandingkan hasil dengan halaman pada filter identik menggunakan waktu WIB tetap. Uji lima role, flag PO, hak PIC, akun nonaktif, injeksi instruksi dari record, perpindahan pengguna/deployment serta percobaan mutasi. Buktikan isolasi seluruh bidang termasuk angka agregat, prompt usulan, judul riwayat dan tautan. Uji dua instance menambah entri, retry, hapus, retensi per entri lama selama chat tetap aktif, penurunan izin dan kegagalan store. Verifikasi data serta notifikasi domain tetap identik sebelum/sesudah.

**[BERHENTI]** Empat gerbang mutu dan hasil uji menjadi dasar penerimaan MVP Proto. Fase 3 memerlukan persetujuan khusus, termasuk untuk simulasi tambahan.

## Fase 3 · Jarwo setelah persetujuan khusus

Catat pemilik, izin akses, kontrak API/replika resmi yang disediakan melalui jalur yang dibolehkan, crosswalk ID, cap waktu dan definisi tiap metrik. Situs Jarwo dan `phmlaporanharian.tech` tetap dikecualikan dari akses. Jangan menebak endpoint atau menghubungkan identitas lewat nama. **Target usulan** adalah adapter server di `src/lib/asisten/sumber/jarwo-resmi/`, entri katalog dan registri per domain serta `tests/unit/bheesa-jarwo.test.ts`. Jika yang disetujui hanya simulasi, pisahkan dari adapter resmi, labeli sintetis, dan batasi pada lingkungan demo yang terisolasi.

**Kriteria uji.** Gunakan sampel resmi yang diizinkan pada waktu, filter dan tahap yang sama. Rekonsiliasi dua denominator PPM dan asal PPM header sebelum mengaktifkan domain. Untuk delivery, verifikasi kewajiban dan pemenuhan historis. Tolak perhitungan persentase dari terkirim dibagi plan, termasuk pada fixture lama. Uji pemisahan lingkungan, akses, timeout, hasil parsial dan data usang. OEE dan 2HK tetap belum tersedia.

**[BERHENTI]** Tunjukkan rekonsiliasi, domain yang masih tertutup dan empat gerbang mutu atas edit fase ini.

## Fase 4 · Keputusan sumber dan privasi

Identifikasi pemilik sumber penjualan/inventory, arti item rusak, satuan serta batas kewenangan. Penjualan tetap belum tersedia dalam mandat ini. Voice, wake-word dan berkas memerlukan keputusan terpisah tentang consent, PII, retensi, scanning, redaksi serta ukuran/tipe. **Target** berupa pembaruan katalog keputusan di dokumen discovery dan `src/lib/asisten/{config,katalog-metrik}.ts` hanya bila ada keputusan yang mengubah perilaku yang diizinkan. Catat nama berkas adapter dan tes baru setelah kontrak sumber tersedia.

**Kriteria uji.** Periksa bahwa PO tidak pernah menjadi angka penjualan, istilah ambigu meminta klarifikasi dan fitur yang belum disetujui tidak memperoleh akses mikrofon, upload atau sumber eksternal. Jika ada domain baru yang disetujui, ulangi uji paritas, retensi, otorisasi serta isolasi Fase 2.

**[BERHENTI]** Laporkan keluaran gerbang mutu, hasil yang terverifikasi dan keputusan yang masih terbuka.
