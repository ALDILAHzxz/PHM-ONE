# Inventaris data Bheesa

Keadaan kode per 5 Desember 2026. Dokumen ini mencatat **apa yang benar-benar
dibaca Bheesa**, lewat fungsi mana, dan siapa yang boleh melihatnya. Bila sebuah
kolom tidak tercantum di sini, ia tidak pernah meninggalkan server.

Acuan: [spesifikasi v1.1](../../SPEC_ASISTEN_ANALITIK_PHM.md),
[audit Fase 0](../discovery/AUDIT.md), [rencana fase](../discovery/PLAN.md).

## 1. Prinsip

1. **Tidak ada rumus kedua.** Setiap angka dihitung oleh fungsi yang juga dipakai
   halaman modulnya. Adapter di `src/lib/asisten/sumber/proto.ts` memanggil
   repository, bukan menyusun agregasi sendiri.
2. **Lingkup baris ikut di dalam kueri.** `saring()`, `sumberMpr()`,
   `daftarJarwo()` dan `daftarPo()` menerima `user`, jadi pembatasan departemen
   dan PIC terjadi di tempat yang sama dengan halaman.
3. **Proyeksi kolom sebelum keluar server.** `src/lib/asisten/alat/dasar.ts`
   memetakan baris repository menjadi objek yang sengaja sempit.
4. **`db()` bukan untuk data domain.** Di arsitektur tanpa SQL, `db()` memberi
   seluruh snapshot tanpa filter — padanan "SQL bebas" yang dilarang. Ia hanya
   dipakai untuk master data yang publik bagi semua pengguna. Dijaga oleh
   `tests/unit/bheesa-penjaga.test.ts`.

## 2. Domain yang tersambung

| Domain | Sumber baca | Izin | Halaman pembanding |
| --- | --- | --- | --- |
| DPR / Problem Report | `repositories/reports.ts` (`saring`, `urutkan`, `halamankan`, `cariLaporan`, `keBaris`), `repositories/dashboard.ts` (`statDashboard`) | lingkup baris saja, semua role | `/reports`, `/dashboard` |
| Analysis | `lib/analysis.ts` (`analisis`), `lib/mpr/index.ts` (`perKunci`, `tervalidasi`) | `analysis.view` | `/analysis` |
| MPR | `repositories/mpr.ts` (`sumberMpr`), `lib/mpr/index.ts` (`kpi`, `kpiDuaBulan`, `peringkatDept`, `terbaikUser`) | lingkup baris saja, semua role | `/mpr` |
| Inbox Laporan Jarwo di Proto | `repositories/jarwo.ts` (`daftarJarwo`, `sebaranJarwo`, `belumDitangani`) | lingkup baris saja, semua role | `/jarwo` |
| Purchase Order | `repositories/po.ts` (`daftarPo`) | `po.view` | `/purchasing/po` |

Master data publik: `repositories/master.ts` (`namaDepartemen`, `opsiDepartemen`,
`opsiKategori`) dan `db().machines` / `db().categories` / `db().users` untuk nama.

## 3. Kolom yang dikirim ke klien

### DPR (`BarisDprAman`)

`nomor`, `href`, `status`, `prioritas`, `departemen`, `mesin`, `deskripsi`
(dipotong 140 karakter), `tanggal`, `tenggat`, `aging`, `overdue`, `pic`.

Detail record menambahkan grid rincian (dampak, kategori, line/area, deskripsi
sampai 400 karakter) dan delapan entri riwayat terakhir (`aksi`, `oleh`, `pada`).

**Tidak dikirim:** URL dan metadata media (`url`, `thumbnailUrl`, `mimeType`,
`sizeBytes`), id pengguna, isian penanganan mentah, catatan internal.

### Inbox Jarwo (`BarisJarwoAman`)

`nomor`, `href`, `customer`, `part`, `penyebab` (90 karakter), `severity`,
`departemen`, `diterima`, `tenggat`, `status`, dan `dpr` **hanya bila** DPR
tertautnya memang boleh dibuka pengguna itu (`BarisJarwo.dpr.boleh`).

### Purchase Order (`BarisPoAman`)

`nomor`, `href`, `vendor`, `status`, `jumlahItem`, `totalQty`, `tenggat`,
`dibuat`.

**Tidak dikirim:** `items[].price`, `sourceEmail` (termasuk `from`, `subject`,
`bodyText`), `notes`, `linkedReportIds`. Nilai uang tertutup untuk semua role di
fase ini — penegaknya tipe keluaran `BarisPoAman` di `alat/dasar.ts`, dan §8.8
spesifikasi menyebut alasannya:
hak lihatnya belum ditetapkan pemilik data.

### MPR

Agregat (`masuk`, `selesai`, `terbuka`, `medianTanggap`, `medianSelesai`) dan
peringkat (`nama`, `departmentName`, `n`, `medianJam`, `apresiasi`). Peringkat
orang selalu disertai catatan bahwa angkanya bukan penilaian HR.

## 4. Lingkup berwenang

Dihitung `lingkup()` di `sumber/proto.ts`, ditampilkan di setiap jawaban:

| Role | Level | Yang terlihat |
| --- | --- | --- |
| PIMPINAN, ADMIN | `all` | semua departemen |
| KADEPT, LEADER | `department` | departemennya dan laporan tempat ia PIC |
| KARYAWAN | `own` | laporan yang ia buat, atas namanya, atau menugaskannya PIC |

Permintaan filter departemen dari role sempit diabaikan (`deptEfektif`), bukan
ditolak dengan pesan galat — hasilnya tetap lingkupnya sendiri.

## 5. Yang sengaja belum tersambung

Terdaftar di `TAK_TERSEDIA` (`src/lib/asisten/config.ts`) dan selalu dijawab
"belum tersedia", tanpa angka:

| Kunci | Alasan |
| --- | --- |
| `sales` | Tidak ada sumbernya di Proto. PO adalah pembelian, bukan penjualan. |
| `inventory` | Tidak ada sumbernya di Proto. |
| `delivery`, `production` | Hanya ada sebagai fixture gaya Jarwo, yang tidak terdaftar di registri. |
| `ppm` | Penyebutnya berbeda antar panel di sumber aslinya dan belum direkonsiliasi (§A2.4). |
| `oee`, `2hk` | Rumusnya belum dikonfirmasi PHM. |
| `po_nilai` | Hak lihat nilai uang belum ditetapkan pemilik data. |

Fixture di `src/lib/asisten/sumber/jarwo-gaya/` tetap ada untuk pekerjaan Fase 3,
tetapi **tidak diimpor** oleh registri; uji penjaga menggagalkan build bila ada
yang mengimpornya.

## 6. Hal yang masih perlu jawaban pemilik data

1. Hak lihat nama orang, nama customer/vendor, qty, dan nilai uang per role.
2. Kebijakan retensi riwayat percakapan — sampai itu ada, riwayat hanya hidup di
   tab peramban (`sessionStorage`).
3. Pemilik definisi metrik dan jalur eskalasi bila angka Bheesa dan angka layar
   lain berbeda.
4. Kontrak sumber resmi Jarwo (API atau replika) sebelum domain delivery,
   quality dan production boleh diaktifkan.
