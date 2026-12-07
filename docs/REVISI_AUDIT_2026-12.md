# Revisi audit DPR-MPR — 6 Desember 2026

Catatan pelaksanaan 33 revisi dari dokumen *Revisi DPR-MPR Dummy* beserta dua
lampirannya (*Audit Sistem DPR-MPR: Existing vs Prototype* dan *Analisis Dasbor
PHM*).

**Lingkup:** hanya dummy ini. Sistem yang berjalan di `phmlaporanharian.tech`
adalah rujukan tampilan dan perilaku, dan tidak diubah.

**Verifikasi:** `npm run typecheck`, `npm run lint`, `npm test`,
`npm run build`, `npx playwright test`.

---

## Formulir (FRM)

| ID | Perbaikan | Tempatnya |
| --- | --- | --- |
| FRM-01 | Tanggal kejadian tidak bisa melewati hari ini (`max` di input **dan** aturan Zod `when: selalu`). Target selesai terisi otomatis dari priority memakai hari kerja, dan tetap bisa diganti pelapor. | `report/validation.ts`, `report/status.ts` (`targetDariPriority`), `FormLaporan.tsx` |
| FRM-02 | Identitas pelapor diciutkan menjadi satu kartu dengan tombol "Ubah"; departemen tetap terkunci dan ditandai. | `FormLaporan.tsx` (`DataDasar`), `data-form.ts` |
| FRM-03 | Kategori penyebab **wajib**. Daftar kategori 11 → 14 (+ Quality, Safety, Supplier, dan **Lainnya**). Kategori "Lainnya" wajib diberi keterangan. | `seed/master.ts`, `report/validation.ts`, `constants.ts` (`KATEGORI_LAINNYA`) |
| FRM-04 | Bar aksi bawah menyingkir selama daftar pilihan (Combobox) terbuka. | `BarAksiBawah.tsx`, `Combobox.tsx`, `globals.css` (`data-kombo-buka`) |
| FRM-05 | Tombol apung Bheesa naik selama bar aksi terpasang, jadi tidak lagi menutupi tombol Simpan. | `BarAksiBawah.tsx`, `globals.css` (`--h-baraksi`) |
| FRM-06 | Konteks lantai produksi: shift, part number, customer terdampak, jumlah part NG, downtime (menit), dan penanda lini sempat berhenti. Ikut tampil di detail, Analysis, MPR, dan Export Excel. | `types.ts`, `report/validation.ts`, `services/reports.ts`, `reports/[id]/page.tsx`, `analysis/page.tsx`, `mpr/page.tsx`, `api/export/reports` |
| FRM-07 | Bukti **Before** boleh ditambahkan menyusul selama laporan belum ditutup — pelapor, PIC, Leader/Kadept departemen, dan Admin. | `auth/permissions.ts` (`media.upload`), `media/TambahBukti.tsx` |

## Alur dan aturan (ALR)

| ID | Perbaikan | Tempatnya |
| --- | --- | --- |
| ALR-01 | Karyawan boleh **membaca** laporan departemennya dan laporan yang di-PIC-kan ke departemennya. Hak mengubah tidak berubah. Ruang lingkup baca dipisahkan dari ruang lingkup pribadi lewat `bisaBaca()` + parameter `Lingkup`, sehingga "Dashboard Saya" tetap pribadi. | `auth/permissions.ts`, `repositories/reports.ts`, `reports/page.tsx`, `api/export/reports`, `repositories/notifications.ts`, `api/media/[id]` |
| ALR-02 | CAPA: tindakan **korektif** (menghentikan masalah) dan **preventif** (mencegah terulang) jadi dua kolom terpisah — bukan dua jenis laporan. Opsional, supaya laporan lama tetap bisa diajukan. | `types.ts`, `report/validation.ts`, `services/reports.ts`, `PanelAksi.tsx`, `AksiSosial.tsx` |
| ALR-03 | Spanduk antrean validasi di atas isi halaman: bisa ditekan, ikut mengalir bersama halaman (tidak menutupi kontrol), dan hilang saat sudah di `/validasi`. | `layout/Shell.tsx` |
| ALR-04 | Eskalasi overdue bertingkat — **aturan demo**: lewat 1 hari kerja → Kadept, lewat 3 hari kerja → Pimpinan. Dikabarkan satu kali pada hari ambangnya terlampaui. | `constants.ts` (`ESKALASI_OVERDUE`), `report/status.ts` (`tingkatEskalasiOverdue`), `notifications/recipients.ts`, `repositories/notifications.ts` |
| ALR-05 | KPI "Median tunggu validasi" (pengajuan selesai → divalidasi) dan pengingat harian untuk antrean validasi yang menggantung; yang melewati batas dibawa ke Pimpinan. | `lib/mpr/index.ts`, `notifications/recipients.ts`, `repositories/notifications.ts`, `mpr/page.tsx` |
| ALR-06 | **Sudah tepat.** Kadept departemen PIC kedua tetap validator sah; tidak dieskalasi. | `report/status.ts` (`validatorSah`) |
| ALR-07 | Jejak audit lengkap: buat, ubah, arsipkan, tambah/hapus bukti, setiap perubahan status, dan **keluar**. | `services/reports.ts`, `services/auth.ts` (`catatKeluar`), `api/auth/keluar` |
| ALR-08 | Apresiasi tidak bisa diberikan untuk laporan sendiri. | `auth/permissions.ts` (`reaction.toggle`) |
| ALR-09 | "Ubah Laporan" tampil langsung di kartu Aksi, tidak hanya di menu tiga titik. | `PanelAksi.tsx` |

## MPR

| ID | Perbaikan | Tempatnya |
| --- | --- | --- |
| MPR-01 | Dua peringkat yang dulu terbaca seolah satu kini diberi nama berbeda: **"Per departemen penyelesai"** (podium) dan **"Peringkat department pelapor"** (tabel). Setiap KPI punya definisi. | `mpr/page.tsx`, `lib/mpr/index.ts` |
| MPR-02 | Aturan minimal 3 laporan berlaku di **semua** peringkat. Departemen di bawah ambang dipisah ke kelompok "data belum cukup", bukan dihilangkan. | `lib/mpr/index.ts` (`BarisDept.cukup`), `mpr/page.tsx` |
| MPR-03 | KPI diberi nama yang menyebut artinya: "Dibuat bulan ini", "Diselesaikan bulan ini" (termasuk laporan lama), "Masih terbuka". | `mpr/page.tsx` |
| MPR-04 | Podium lebih informatif: avatar inisial, lencana juara 1–3 yang berbeda, batang pembanding, dan porsi terhadap tiga teratas. | `mpr/Podium.tsx` |
| MPR-05 | Bulan yang masih berjalan dibandingkan dengan **tanggal yang sama** bulan lalu (`hinggaTanggal`), dan ditandai "bulan berjalan". | `lib/mpr/index.ts`, `mpr/page.tsx` |
| MPR-06 | Masalah berulang dihitung per **mesin + kategori**, bukan per mesin saja. | `lib/analysis.ts` (`kunciBerulang`), `analysis/page.tsx`, `asisten/sumber/proto.ts` |

## Analysis, dashboard, grafik

| ID | Perbaikan | Tempatnya |
| --- | --- | --- |
| ANL-01 | Corrective/Preventive dihitung dari kolom CAPA yang benar-benar diisi, bukan dari jenis laporan. Ditambah "Selesai tanpa CAPA" dan kartu "Akibat di lini produksi". | `lib/analysis.ts`, `analysis/page.tsx` |
| DSH-01 | Definisi setiap KPI dashboard, termasuk peringatan bahwa OVERDUE beririsan dengan status di sebelahnya dan tidak boleh dijumlahkan. | `dashboard/page.tsx`, `ui/Layout.tsx` (`DefinisiAngka`), `ui/KpiCard.tsx` |
| DSH-02 | Kartu "Problem dari Jarwo" interaktif: angkanya bisa ditekan, ada uraian per departemen, dan tiga laporan terbaru. Sorotan hover yang menyesatkan di halaman Jarwo dihapus karena barisnya memang tidak bisa dibuka. | `dashboard/KartuJarwo.tsx`, `repositories/jarwo.ts`, `jarwo/page.tsx` |
| DSH-03 | Daftar laporan menyebut **"Lewat target N hari"** dan **"umur M hari"**, bukan hanya tanggal target. | `report/status.ts` (`lewatTargetHari`), `reports/ReportList.tsx` |
| CHT-01 | Batang kategori/departemen/mesin diberi warna berbeda per batang, dengan tooltip berisi jumlah dan porsinya. Deret yang maknanya semantik (status, priority) tetap memakai warna statusnya. | `ui/Charts.tsx` |

## Bheesa, pencarian, export, data, nama

| ID | Perbaikan | Tempatnya |
| --- | --- | --- |
| BHS-01 | Tombol "Tanya Bheesa" di header dashboard dihapus; tombol apung sudah ada di semua halaman. | `dashboard/page.tsx` |
| BHS-02 | **Sudah tepat.** Menu samping dan tombol apung hadir di seluruh halaman terautentikasi. | `layout/menu.ts`, `asisten/Bheesa.tsx` |
| BHS-03 | **Selesai untuk fase demo.** Panel disegarkan dan Bheesa punya wajah sendiri sebagai SVG sebaris: ikut tema terang/gelap lewat `currentColor`, berukuran rem sehingga ikut membesar di mode teks Besar, dan tanpa permintaan jaringan. Proporsinya di tombol apung, header panel, dan halaman `/bheesa` dikunci uji E2E. **Aset SVG siap diganti kapan saja di `AvatarBheesa.tsx`** bila gambar akhir dari pemohon sudah ada. | `asisten/AvatarBheesa.tsx`, `asisten/Bheesa.tsx`, `asisten/Percakapan.tsx`, `tests/e2e/bheesa.spec.ts` |
| SRC-01 | **Selesai (versi proto).** Satu komponen `SearchFilterBar` dipakai hampir semua daftar, dan perilakunya dirapikan: tombol kosongkan dan Escape membersihkan kolom seketika sambil menahan fokus di kolom cari, Enter mengirim tanpa menunggu debounce, baris chip tetap muncul bila hanya kata cari yang aktif (agar "Reset semua" terjangkau), popover filter diberi nama aksesibel dan `aria-controls`, dan `periode=rentang` tanpa tanggal tidak lagi kehilangan chipnya. Perilakunya dikunci uji E2E tersendiri. **Penyesuaian visual agar persis sama dengan sistem produksi menunggu tangkapan layar acuan** — ketika acuan itu datang, perubahannya tetap di satu berkas. | `ui/SearchFilterBar.tsx`, `tests/e2e/cari-filter.spec.ts` |
| EXP-01 | Tombol Export Excel di Dashboard dan Analysis, mengikuti filter/periode yang sedang aktif. Berkasnya kini memuat kolom baru: keterangan kategori, shift, part number, customer, lewat target, part NG, downtime, lini berhenti, dan kedua kolom CAPA. | `dashboard/page.tsx`, `analysis/page.tsx`, `api/export/reports` |
| DAT-01 | Data demo dibuat masuk akal: tempat kejadian mengikuti kategori, section diturunkan dari tempat kejadian, mesin diambil dari lokasi itu, dan kolom CAPA serta akibat di lini ikut terisi. Akhiran "(data uji)" pada deskripsi dihapus — mode demo sudah ditandai spanduk di setiap halaman. | `seed/reports.ts`, `seed/uji.ts` |
| NAM-01 | Penulisan "Beesha" → **Bheesa** pada teks yang terlihat pengguna dan pada jejak audit; nama produk di halaman Bheesa mengikuti **DPR-MPR**. | `admin/pengaturan/page.tsx`, `bheesa/page.tsx`, `services/lain.ts`, `(legacy)/sistem/status/page.tsx` |

---

## Aturan demo yang ditambahkan

Dua aturan di bawah ini **belum dikonfirmasi PHM** dan ditandai sebagai aturan
demo di kodenya, seperti kebijakan lain yang belum pasti:

- `SLA_HARI_KERJA` — usulan target selesai dari priority: CRITICAL 1 hari kerja,
  HIGH 3, MEDIUM 7, LOW 14. Hanya mengisi awal kolom Target; pelapor tetap bisa
  menggantinya.
- `ESKALASI_OVERDUE` — eskalasi overdue: 1 hari kerja ke Kadept, 3 hari kerja ke
  Pimpinan.

Keduanya ada di `src/lib/constants.ts` dan cukup diubah di satu tempat bila PHM
menetapkan angka yang berbeda.

## Uji yang ikut berubah

Perubahan perilaku di atas memang mengubah hasil yang diharapkan beberapa uji.
Yang berubah beserta sebabnya:

| Uji | Sebab |
| --- | --- |
| `unit/analysis.test.ts` | Corrective/Preventive dibaca dari kolom CAPA (ANL-01) dan problem berulang dikunci mesin + kategori (MPR-06). |
| `unit/mpr.test.ts` | KPI bertambah `medianValidasi` (ALR-05) dan peringkat dipisah cukup/belum cukup (MPR-02). |
| `unit/permissions.test.ts` | Ruang lingkup baca diperluas (ALR-01). |
| `unit/seed.test.ts` | Kategori penyebab menjadi 14 (FRM-03). |
| `unit/status.test.ts`, `unit/recipients.test.ts` | `lewatTargetHari` (DSH-03) dan eskalasi bertingkat + pengingat antrean validasi (ALR-04/05). |
| `e2e/alur.ts`, `e2e/dpr.spec.ts`, `e2e/fix-laporan.spec.ts`, `e2e/pelengkap.spec.ts`, `e2e/po.spec.ts` | Kategori penyebab wajib (FRM-03), CAPA diisi saat Ajukan Selesai (ALR-02), "Ubah Laporan" terlihat langsung (ALR-09), tooltip batang grafik (CHT-01), dan kolom baru di berkas Excel (EXP-01) — kolom Status dicari dari judulnya supaya penambahan kolom berikutnya tidak memecahkan uji. |
| `e2e/mpr.spec.ts`, `e2e/bheesa.spec.ts` | Label KPI MPR (MPR-03), judul peringkat (MPR-02), dan hilangnya tombol "Tanya Bheesa" di dashboard (BHS-01). |

Dua berkas uji baru: `e2e/cari-filter.spec.ts` (SRC-01: kata cari, chip aktif,
pilihan ganda, reset, popover desktop, dialog filter di HP) dan satu uji
tambahan di `e2e/bheesa.spec.ts` (BHS-03: proporsi wajah Bheesa di tombol
apung, header panel, dan mode Besar/gelap).

## Yang sengaja tidak diubah

- Dashboard per peran tetap per peran: ALR-01 memperluas ruang lingkup **baca**
  pada daftar Problem Report dan ekspornya, bukan mengubah "Dashboard Saya"
  menjadi dashboard departemen.
- CAPA bersifat opsional, bukan syarat baru untuk "Ajukan Selesai", supaya
  laporan yang sudah berjalan tidak terhenti.
- Kontrol aksi di navbar tetap tanpa teks terlihat.
