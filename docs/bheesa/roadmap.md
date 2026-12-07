# Yang sengaja belum dikerjakan

Daftar ini bukan "nanti saja". Setiap butir berhenti di tempat yang sama:
**butuh keputusan pemilik data atau kontrak sumber**, bukan butuh kode.

## Perlu keputusan pemilik data

| Hal | Yang dibutuhkan sebelum dikerjakan |
| --- | --- |
| Riwayat percakapan di server | Kebijakan retensi, hak hapus, isi yang boleh disimpan, dan batas entri. Sekarang riwayat hanya hidup di tab peramban (`sessionStorage`), diberi label "Riwayat tab ini" supaya tidak ada yang mengandalkannya. Penyimpanan server hanya boleh menulis ke namespace `bheesa:*`, tidak pernah ke data domain. |
| Nilai uang Purchase Order | Hak lihat per role. Bawaannya tertutup: proyeksi `poAman()` membuang `price`, `sourceEmail` dan `notes` sebelum apa pun meninggalkan server, dan tipe keluarannya tidak punya tempat untuk harga. |
| Nama orang pada peringkat | Konfirmasi hak lihat identitas. Peringkat sekarang menampilkan nama dalam lingkup yang sama dengan halaman MPR, dan selalu disertai catatan bahwa itu bukan penilaian HR. |
| Target/ambang metrik | PHM belum menetapkan target completion rate maupun median. Karena itu angka tampil netral, tanpa warna "aman/waspada/kritis" yang dikarang. |
| Arti "item rusak" | Sampai ada definisi resmi, pertanyaannya diklarifikasi. |

## Perlu kontrak sumber

| Hal | Yang dibutuhkan |
| --- | --- |
| Delivery, quality (PPM), production, OEE, 2HK | API atau replika resmi Jarwo lewat jalur yang dibolehkan, crosswalk ID, cap waktu, dan definisi per metrik. PPM perlu rekonsiliasi dua penyebut lebih dulu (§A2.4 spesifikasi). Situs Jarwo dan `phmlaporanharian.tech` tetap dikecualikan dari akses, dan ada uji yang menggagalkan build bila ada rujukan ke sana. |
| Penjualan dan inventory | Pemilik sumber dan arti angkanya (order, invoice, pembayaran, qty terkirim, atau revenue net). PO tidak boleh menjadi penggantinya. |

## Perlu kajian privasi atau keamanan tersendiri

| Hal | Catatan |
| --- | --- |
| Tanya dengan suara dan wake-word | Butuh consent, kebijakan PII, retensi rekaman, dan izin mikrofon. Tidak ada tombolnya di UI — bukan dinonaktifkan, memang tidak dibuat. |
| Lampiran berkas | Butuh kebijakan ukuran/tipe, pemindaian, dan redaksi. |
| Export PDF/Excel dan bagikan tautan dari jawaban | Di luar lingkup baca-saja fase ini; halaman modul sudah punya export sendiri. |

## Perbaikan teknis yang diketahui

| Hal | Keadaan sekarang |
| --- | --- |
| Pembatas laju lintas instance | `src/lib/asisten/batas.ts` menghitung di memori satu instance, jadi batas efektifnya `n × jumlah instance`. Cukup untuk menahan klik berulang; kuota sungguhan perlu penyimpanan bersama. |
| Perapi kalimat dengan model bahasa | Renderer templat sengaja menjadi satu-satunya jalur, supaya Bheesa berfungsi penuh tanpa kunci API dan tidak ada jalan bagi model untuk menghasilkan angka. Bila nanti ditambahkan, ia hanya boleh menerima fakta yang sudah dihitung, hanya menulis ringkasan dan pertanyaan lanjutan, dan setiap angka pada keluarannya harus dicocokkan ke fakta; gagal cocok atau timeout berarti kembali ke templat. |
| Jendela halaman Analysis | Halaman hanya mengenal 7 hari dan bulan berjalan. Untuk rentang lain, jawaban ditandai `partial` dengan penjelasan, bukan ditautkan ke angka yang berbeda. |
| Tren 30 hari | `statDashboard` selalu mengembalikan 30 hari terakhir; renderer memotongnya ke periode yang diminta. Periode lebih panjang dari 30 hari karena itu tidak menampilkan grafik tren penuh. |
