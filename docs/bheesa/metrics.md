# Katalog metrik Bheesa

Versi katalog: `demo-1` (`VERSI_METRIK` di `src/lib/asisten/katalog-metrik.ts`).
Setiap jawaban Bheesa mencantumkan versi ini, sehingga angka lama bisa dilacak ke
definisi yang berlaku saat itu.

Aturan berkas katalog: **mengutip, bukan merumuskan ulang.** Kolom "dihitung di"
menunjuk fungsi yang benar-benar menghitungnya. Bila rumus di kode berubah, entri
katalog yang menyusul — tidak sebaliknya.

## Tersedia

| Metrik | Satuan | Rumus | Dihitung di |
| --- | --- | --- | --- |
| Jumlah DPR | laporan | Banyaknya laporan dalam ruang lingkup pengguna pada filter yang diberikan | `repositories/reports.ts → saring()` |
| DPR overdue | laporan | `dueDate` lewat hari ini dan status bukan COMPLETED/CANCELLED | `report/status.ts → isOverdue()` |
| Aging | hari | reportedAt → verifiedAt bila COMPLETED, selain itu sampai hari ini | `report/status.ts → agingHari()` |
| Completion rate tervalidasi | % | Laporan tervalidasi dibagi total laporan periode itu | `lib/analysis.ts → analisis().completionRate` |
| Problem berulang | kejadian | Kelompok per mesin atau kategori dengan n ≥ ambang | `lib/analysis.ts → analisis().berulang` |
| Rata-rata penyelesaian | jam | Rata-rata createdAt → verifiedAt, hanya yang tervalidasi | `lib/analysis.ts → analisis().rataSelesai` |
| Tervalidasi | laporan | COMPLETED + ada validator + validator bukan orang yang terlibat langsung | `lib/mpr/index.ts → tervalidasi()` |
| Median waktu tanggap | jam | Median createdAt → riwayat pertama yang menandai penanganan dimulai | `lib/mpr/index.ts → kpi()` |
| Median waktu penyelesaian | jam | Median createdAt → verifiedAt, hanya yang tervalidasi | `lib/mpr/index.ts → kpi()` |
| Kelayakan peringkat | laporan | Minimal 3 problem tervalidasi; urut jumlah, lalu median tercepat | `lib/mpr/index.ts → terbaikUser()` |
| Laporan Jarwo belum ditangani | laporan | `jarwoStatus = TERBUKA` dan belum tertaut DPR | `repositories/jarwo.ts → belumDitangani()` |
| Laporan Jarwo belum dipetakan | laporan | `departmentId` masih null | `repositories/jarwo.ts → saringJarwo()` |
| Jumlah Purchase Order | PO | Banyaknya PO pada filter status/periode, tanpa nilai uang | `repositories/po.ts → daftarPo()` |

### Catatan penting

- **Overdue adalah dimensi terpisah**, bukan status. Jangan dijumlahkan ke angka
  status; Bheesa menuliskan peringatan itu di kalimat ringkasannya.
- **Tervalidasi lebih ketat daripada COMPLETED.** Seluruh angka MPR memakai
  definisi ketat itu, sama dengan halaman MPR.
- **Peringkat orang bukan penilaian HR.** Kalimat itu wajib ikut dan diuji.
- **Tidak ada ambang target yang dikarang.** Completion rate dan median tampil
  netral karena PHM belum menetapkan targetnya; lihat `render/frasa.ts`.
- **Halaman Analysis hanya punya dua jendela** (7 hari terakhir dan bulan
  berjalan). Untuk rentang lain, jawaban Bheesa ditandai `partial` dengan
  penjelasan bahwa angkanya tidak bisa dibandingkan di halaman itu.

## Belum tersedia

| Metrik | Status | Alasan |
| --- | --- | --- |
| Penjualan / omzet | `not_available` | Tidak ada sumbernya di Proto |
| Inventory / stok | `not_available` | Tidak ada sumbernya di Proto |
| Delivery (plan vs terkirim) | `not_available` | Hanya ada sebagai fixture, bukan data Proto |
| Pencapaian produksi | `not_available` | Hanya ada sebagai fixture, bukan data Proto |
| PPM | `not_available` | Penyebut berbeda antar panel di sumber aslinya (471/273.769 vs 471/124.141) dan belum direkonsiliasi |
| OEE | `not_available` | Rumus dan pembagian shift belum dikonfirmasi PHM |
| 2HK | `not_available` | Definisi belum dikonfirmasi PHM |
| Nilai uang PO | `not_available` | Hak lihat belum ditetapkan pemilik data |

Dua metrik terakhir di daftar fixture (`quality_ppm`, `production_pareto_4m`)
tetap ada di katalog untuk pekerjaan Fase 3, tetapi tidak bisa dipanggil karena
tool-nya tidak terdaftar di registri.

## Istilah ambigu

| Istilah | Perilaku Bheesa |
| --- | --- |
| "karyawan terbaik" | Menanyakan ukurannya: problem tervalidasi terbanyak, penyelesaian tercepat, atau per departemen. Output produksi dan kuis disebut sebagai belum tersedia. |
| "item rusak" | Menanyakan artinya: DPR berdampak Quality, DPR kategori Machine, atau mesin yang sering bermasalah. Disertai catatan bahwa NG/PPM pabrik belum punya sumber di Proto. |
| "performa", "kinerja", "laporan" tanpa modul | Menawarkan chip modul yang boleh dilihat pengguna. |
| "bulan ini" | Dijawab dengan rentang tanggal eksplisit pada lencana periode. |
