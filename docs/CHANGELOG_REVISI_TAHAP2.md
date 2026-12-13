# Changelog Revisi Fitur Tahap 2

Branch: `feat/revisi-fitur-tahap2` (tidak di-push ke `main`).
Sumber permintaan: `REVISI_FITUR_PHM-ONE_TAHAP2.md`.
Hanya repositori prototipe ini yang diubah. Sistem perusahaan dan sistem
referensi tidak dibuka, diubah, atau diuji.

Urutan kerja mengikuti dokumen: 1a → 1b → 4 → 5 → 3 → 10 → 7 → 6 → 8 → 9 → QA.
**Revisi 2 (daftar akun demo di halaman login) tidak dikerjakan** karena masih
menunggu persetujuan atasan. Halaman login, daftar akun demo, dan kata sandi
demo tidak berubah (lihat bagian QA).

Tidak ada dependensi baru.

| Commit | Revisi |
| --- | --- |
| `588f7b9` | 1a: label "Disubmit N hari yang lalu" |
| `fd58609` | 1b: warna bar bawah mobile |
| `17cad50` | 4: pelapor membatalkan laporan OPEN |
| `5257133` | 5: CANCELLED tidak pernah "Lewat target" |
| `9b84bc3` | 3: tren dan KPI Dashboard mengikuti periode |
| `7fbfa34` | 10: rentang tanggal terbalik |
| `7dd4920` | 7: kartu "tugas aktif" |
| `fdbcb7f` | 6: target manual tidak tertimpa |
| `1a1c96d` | 8: peringatan deskripsi kurang jelas |
| `91c03ec` | lanjutan 4: uji lama disesuaikan dengan izin baru |
| `c9c9e7e` | 9: ringkasan "Periksa & Simpan" ikut cek aturan |

Satu commit untuk tiap revisi, Revisi 1 dua commit. Uji `dpr.spec.ts` yang
masih mengharapkan pelapor ditolak saat membatalkan baru ketahuan setelah
Revisi 4, jadi diperbaiki dalam commit terpisah (`91c03ec`), tidak digabung
ke commit Revisi 9.

---

## Catatan umum: data demo berbeda dari contoh di permintaan

Data demo dibangkitkan relatif terhadap tanggal server. Selama pengerjaan
tanggal berganti ke 14 Des 2026, sehingga nomor dari contoh permintaan berada
di status lain. Contohnya DPR-202612-0019 berstatus OPEN, DPR-202612-0024
COMPLETED, dan DPR-202609-0073 COMPLETED. Karena itu uji otomatis mencari
laporan berdasarkan sifatnya (status, pelapor, tanggal), bukan nomornya.
Uji e2e mengunci jam browser ke 13 Des 2026 10.00 WIB bila hasilnya
bergantung pada tanggal.

---

## Revisi 1a: "umur" diganti "Disubmit"

**Yang diubah**
- Fungsi hari bersama `src/lib/date/days.ts`:
  - `tanggalWib`
  - `calendarDaysBetween(a, b)` menghitung hari **kalender WIB**, bukan selisih 24 jam.
  - `submittedLabel(createdAt, now)` menghasilkan "Disubmit hari ini", "Disubmit kemarin", atau "Disubmit N hari yang lalu".
- `ymd` dan `selisihHari` di `src/lib/format.ts` kini meneruskan ke fungsi itu, jadi semua hitungan hari di aplikasi ikut satu aturan.
- `RelativeTime`:
  - kini komponen klien yang menampilkan label Disubmit;
  - title-nya "Disubmit {tanggal, jam} WIB";
  - diperbarui tiap 60 detik.
- Kartu (mobile) selalu menampilkan baris jam: "Target …" atau "Lewat target N hari", lalu label Disubmit. Ini juga berlaku untuk COMPLETED/CANCELLED.

**File:** `src/lib/date/days.ts` (baru), `src/lib/format.ts`,
`src/components/ui/RelativeTime.tsx`, `src/components/reports/ReportList.tsx`.

**Keputusan**
- Label dihitung dari `createdAt` (kapan laporan disubmit), bukan waktu kejadian.
- `createdAt` di masa depan (jam perangkat terlambat) dibaca "hari ini".
- Hydration mismatch dicegah begini: render server memakai jam server, lalu komponen dipasang ulang di klien (`key` berganti setelah mount) dengan jam perangkat.

**Uji:** `tests/unit/tanggal-hari.test.ts` (8 uji, termasuk batas 23.50 → 00.10 WIB). E2E: label di Dashboard, Problem Report, Arsip, My Problem; laporan COMPLETED tetap berlabel.

## Revisi 1b: bar bawah mobile

**Yang diubah:** token warna nav baru di `globals.css` (`--nav-*`) dan pemetaan di `tailwind.config.ts`. `Shell.tsx` memakai token itu. Tab aktif mendapat garis indikator 3 px dan pil di belakang ikon. Tinggi bar tetap 65 px.

**Nilai akhir warna dan kontras** (diukur dengan rumus WCAG):

| Mode | Elemen | Warna | Kontras |
| --- | --- | --- | --- |
| Terang | Latar bar | `#2c2c63` (navy) | — |
| Terang | Ikon/teks tidak aktif | `#c9cdeb` | 8,14 : 1 |
| Terang | Ikon/teks aktif | `#ffffff` | 12,75 : 1 |
| Terang | Aktif di atas pil `rgba(255,255,255,.12)` | `#ffffff` | 8,88 : 1 |
| Terang | Indikator aktif | `#ffffff` | 12,75 : 1 |
| Gelap | Latar bar | `#1a1d27` (charcoal netral) | — |
| Gelap | Ikon/teks tidak aktif | `#aab0c4` | 7,78 : 1 |
| Gelap | Ikon/teks aktif | `#ffffff` | 16,81 : 1 |
| Gelap | Aktif di atas pil `rgba(255,255,255,.10)` | `#ffffff` | 12,43 : 1 |
| Gelap | Indikator aktif | `#ff4d58` | 5,17 : 1 |

Batas: border `#23234f` (terang) / `rgba(255,255,255,.08)` (gelap); bayangan `--nav-shadow`; fokus keyboard pakai outline warna teks aktif.

**Keputusan**
- Merah merek `#E1232E` tidak dipakai sebagai indikator di mode terang, karena di atas navy hanya 2,72 : 1 (di bawah 3 : 1). Indikator terang memakai putih.
- **Catatan:** cincin tombol "New" di mode gelap terhadap latar bar 2,54 : 1. Sebelumnya 2,31 : 1, jadi naik tetapi masih di bawah 3 : 1. Tombolnya tetap dikenali lewat ikon dengan kontras 6,61 : 1 dan labelnya. Bila cincin itu harus ≥ 3 : 1 sendiri, warnanya perlu diputuskan (lihat "Butuh keputusan").

**File:** `src/app/globals.css`, `tailwind.config.ts`, `src/components/layout/Shell.tsx`.

**Uji:** E2E membaca warna terhitung (terang navy, gelap charcoal, indikator merah terang di gelap).

## Revisi 4: "Batalkan laporan" oleh pelapor

**Yang diubah**
- Izin `report.cancel` (`src/lib/auth/permissions.ts`) mendapat jalur baru: **pelapor** (bukan PIMPINAN) boleh membatalkan laporannya sendiri **hanya selama OPEN**.
- Jalur lama manajer tidak berubah: Admin, atau Leader/Kadept departemennya, untuk OPEN/ON PROGRESS/WAITING.
- Aturan ditegakkan di layanan `batalkan()` lewat `assertCan`, bukan hanya dengan menyembunyikan tombol.
- Alasan wajib, minimal 3 karakter setelah trim. Aturan ini ada di `validation.ts` (`MIN_ALASAN_BATAL`, `galatAlasanBatal`) dan dipakai skema zod maupun layanan. Alasan yang terlalu pendek dijawab 422.
- Laporan menyimpan `cancelledAt` dan `cancelledBy`. Riwayat dan Audit tercatat.
- UI:
  - tombol "Batalkan laporan" (varian baru `outline-danger`, kontras 6,37 : 1 terang dan 6,70 : 1 gelap) di kotak Aksi;
  - dialog "Batalkan laporan?" dengan nomor laporan dan kolom "Alasan pembatalan";
  - fokus masuk ke kolom alasan, Esc menutup, dan fokus kembali ke tombol pemicu;
  - menu titik tiga hanya menampilkan "Batalkan" bila tombol di kotak Aksi tidak tampil.

**File:** `permissions.ts`, `validation.ts`, `services/reports.ts`, `types.ts`, `PanelAksi.tsx`, `Button.tsx`.

**Uji:**
- `permissions.test.ts`: matriks diperbarui, plus uji pelapor OPEN vs ON PROGRESS.
- E2E: dialog, banner, riwayat, toast, daftar ikut berubah.
- Server menolak (403) bila yang membatalkan bukan pelapor, atau bila laporan pelapor sendiri sudah ON PROGRESS. Alasan pendek dijawab 422.

## Revisi 5: CANCELLED tidak pernah "Lewat target"

**Yang diubah (`src/lib/report/status.ts`)**
- `lewatTargetHari` selalu 0 untuk CANCELLED.
- `agingHari` untuk CANCELLED berhenti di tanggal batal. Status lain tidak berubah.
- Urutan "Target terdekat" menaruh laporan yang belum selesai di atas, lalu COMPLETED/CANCELLED di bawah. Kedua kelompok diurutkan menurut target.

**Tanggal batal untuk data CANCELLED lama**, diambil dengan urutan cadangan `waktuBatal()`:
1. `cancelledAt` (diisi untuk pembatalan baru sejak Revisi 4);
2. waktu entri Riwayat terakhir yang berpindah ke CANCELLED;
3. `updatedAt` (kolom ini **tidak ada** di model prototipe, jadi dilewati);
4. tidak ada tanggal: aging tidak dihentikan.

Semua laporan CANCELLED di data seed memakai cadangan no. 2 (Riwayat). Ini diuji, supaya cadangan no. 4 tidak diam-diam terpakai.

**KPI Overdue sebelum/sesudah:** 177 → 177. `isOverdue` memang sudah mengecualikan COMPLETED/CANCELLED. Yang salah hanya label kartu:
- 5 kartu CANCELLED sebelumnya menampilkan "Lewat target". Contohnya DPR-202609-0066 "Lewat target 78 hari".
- Sesudahnya tidak ada lagi. DPR-202609-0066 kini "Target 27 Sep" dengan Aging 1 hari.

**Efek samping:**
- Pada urutan **"Aging terlama"**, laporan CANCELLED turun ke bawah, karena aging-nya kini berhenti di tanggal batal dan tidak terus bertambah.
- Jawaban Bheesa tentang aging ikut nilai baru. Kodenya tidak diubah; Bheesa sudah membaca baris yang sama (`keBaris`).

**File:** `src/lib/report/status.ts`, `src/lib/data/repositories/reports.ts`.

**Uji:** `tests/unit/revisi-tahap2-batal.test.ts` (11 uji). E2E: kartu CANCELLED tanpa "Lewat target"; COMPLETED/CANCELLED ada di bawah pada "Target terdekat".

## Revisi 3: tren dan KPI Dashboard mengikuti periode

**Yang diubah**
- `rentangPeriode()` di `query.ts` menerjemahkan periode menjadi rentang dan judul grafik: "Tren 30 hari" (Semua), "Tren hari ini", "Tren 7 hari", "Tren Desember 2026", "Tren November 2026", atau "Tren 1 Des – 10 Des 2026".
- `hariTren()` di `dashboard.ts` membuat satu titik per hari dari awal periode sampai min(akhir periode, hari ini). Hari yang belum tiba tidak digambar sebagai 0.
- Tanpa periode, grafik tetap 30 hari. Bheesa tetap 30 hari, karena argumen rentang bersifat opsional.
- Grafik:
  - untuk lebih dari 62 hari, titik bernilai 0 tidak digambar agar garis tetap terbaca (opsi `jarangkanNol`, hanya di Dashboard);
  - satu titik saja diberi label di tengah;
  - garis tidak putus-putus.

**Keterangan vs sembunyikan KPI:** dipilih **keterangan**. KPI "Hari ini" dan "Bulan ini" tetap tampil, dengan catatan "Mengikuti periode terpilih" saat periode aktif. Menyembunyikannya akan merusak grid 9 kartu dan membuat letak kartu bergeser antar periode.

**File:** `src/lib/report/query.ts`, `src/lib/data/repositories/dashboard.ts`, `src/app/(app)/dashboard/page.tsx`, `src/components/ui/Charts.tsx`.

**Uji:** `tests/unit/periode-tren.test.ts`. E2E:
- jumlah titik dan jumlah total sama dengan "laporan ditemukan" untuk tiap periode;
- tanpa periode tetap 30 titik;
- titik grafik tetap membuka daftar hari itu;
- garis tidak putus (`chart-tidak-putus.spec.ts`).

## Revisi 10: rentang tanggal terbalik

**Yang diubah**
- `galatRentang(dari, sampai)` dan `PESAN_RENTANG_TERBALIK` di `query.ts` dipakai bersama oleh tampilan dan pembacaan URL.
- Rentang terbalik tidak diterapkan: daftar tidak disaring, dan `rentangPeriode` mengembalikan "Semua".
- Kontrol "Pilih rentang" (`SearchFilterBar` → `KontrolPeriode`) memegang draf tanggal lokal dan hanya menerapkannya bila sah. Saat galat:
  - teks galat + ikon dengan `role="alert"`;
  - `aria-invalid` dan `aria-describedby` di kedua kolom;
  - border merah.

**Hasil cek "Pilih rentang" di Problem Report:** Dashboard, Problem Report, Analysis, Jarwo, PO, dan Audit memakai **komponen yang sama** (`SearchFilterBar`). Perbaikan ini berlaku identik di semua halaman itu, dan tidak ada salinan kontrol lain yang perlu diperbaiki.

**File:** `src/lib/report/query.ts`, `src/components/ui/SearchFilterBar.tsx`.

**Uji:** unit `galatRentang` dan `rentangPeriode`. E2E (3 uji):
- di Dashboard dan Problem Report, Dari > Sampai menampilkan galat (ikon + teks, `aria-invalid`, `aria-describedby`), filter tidak diterapkan, dan tanggal tidak ditukar otomatis;
- Dari = Sampai sah dan langsung diterapkan;
- URL dengan rentang terbalik tidak menyaring.

## Revisi 7: kartu "tugas aktif"

**Yang diubah**
- Satu definisi, `STATUS_TUGAS_AKTIF = ['OPEN', 'ON_PROGRESS']` (`constants.ts`), dipakai oleh:
  - angka kartu Dashboard (`jumlahTugasPic`);
  - tautan kartu;
  - filter My Problem.
- Kartu berbunyi "N tugas aktif untuk Anda (OPEN + ON PROGRESS)". Tautannya membuka `/my-problem?tab=ditugaskan&status=OPEN,ON_PROGRESS`.
- My Problem menampilkan satu chip gabungan, "Tugas aktif: OPEN + ON PROGRESS", yang bisa dihapus.

**Keputusan**
- WAITING tidak lagi dihitung sebagai tugas aktif, mengikuti label di permintaan. Contoh: LDR-001 dari 17 menjadi 15.
- Hanya laporan bersumber MANUAL yang dihitung, sama seperti sebelumnya. Tidak ada akun demo yang punya tugas aktif bersumber Jarwo.

**File:** `constants.ts`, `dashboard.ts`, `reports.ts` (`ditugaskanKe`), `KartuTugas.tsx`, `SearchFilterBar.tsx` (`chipGabung`), `my-problem/page.tsx`.

**Uji:** E2E untuk Karyawan dan Leader: angka kartu sama dengan "laporan ditemukan", dan chip bisa dihapus.

## Revisi 6: target manual tidak tertimpa

**Yang diubah (`FormLaporan.tsx`)**
- Penanda `targetManual` diset saat kolom Target diubah sendiri.
- Mengganti priority saat penanda aktif:
  - target tidak diubah;
  - muncul "Sesuaikan target ke [tanggal]?" dengan [Ya] [Tidak] di wilayah `role="status"`.
- **Ya** mengisi hasil hitung baru dan melepas penanda. **Tidak** membiarkan target, dan pertanyaan muncul lagi pada penggantian priority berikutnya.
- Tanpa penanda, perilaku lama tetap: target mengikuti priority. SLA hari kerja tidak diubah.
- Teks bantuan priority menyebut bila target sudah diubah sendiri, supaya tidak tertulis "terisi otomatis" padahal tidak.
- Riwayat: `ubahLaporan` sudah mencatat "Target selesai: lama → baru". Ini kini diuji.

**Asumsi**
- Di **Ubah Laporan**, target tersimpan yang berbeda dari hasil `targetDariPriority(tanggal kejadian, priority)` dianggap manual. Laporan lama tidak menyimpan penanda, jadi ini satu-satunya petunjuk yang ada.
- Aturan yang sama dipakai saat **draf dilanjutkan**, karena draf juga tidak menyimpan penanda.
- Mengubah tanggal kejadian tidak menghitung ulang target. Ini perilaku lama dan tidak diminta berubah.

**File:** `src/components/reports/FormLaporan.tsx`.

**Uji (E2E):**
- form baru: tanpa ubah manual target ikut priority;
- setelah diubah manual: Tidak lalu Ya, dioperasikan dengan **keyboard**;
- Ubah Laporan: target lama dianggap manual, Ya menghitung ulang, dan Riwayat mencatat "Target selesai: … → …".

## Revisi 8: peringatan deskripsi kurang jelas

**Yang diubah**
- `deskripsiKurangJelas()` di `src/lib/report/aturan-form.ts` memakai regex persis dari permintaan, setelah trim: `/(\p{L})\1{4,}/iu` atau `/^\p{L}{10,}$/u`.
- Di bawah kolom Deskripsi muncul peringatan kuning:
  - teks persis "Deskripsi kurang jelas. Contoh: Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00.";
  - ikon segitiga dan teks dalam wilayah `role="status"`;
  - dirujuk `aria-describedby` dari kolom;
  - dinilai ±300 ms setelah berhenti mengetik.
- Non-blokir: tombol Simpan dan aturan minimal 10 karakter tidak berubah.
- Kontras teks peringatan: 5,64 : 1 terang (`#8c5207` di atas `#fbf1e0`) dan 5,88 : 1 gelap.

**File:** `src/lib/report/aturan-form.ts` (baru), `FormLaporan.tsx`.

**Uji:** `tests/unit/aturan-form.test.ts`:
- memicu: "aaaaaaaaaa", "bkfjbsdfhosuefksjnfuer";
- tidak memicu: "Press 110T-01 berhenti mendadak 3 kali sejak pukul 08.00", "Part PHM-1126-0082 ditolak QC", "Dokumen 0412/WHS-IN/11/2026 belum diterima", "PHM-1126-0082", "0000000000";
- ditambah beberapa kasus tepi.

E2E: peringatan muncul dan hilang saat mengetik, punya ikon dan `aria-describedby`, dan tidak masuk alasan tombol Simpan.

## Revisi 9: ringkasan "Periksa & Simpan" ikut cek aturan

**Yang diubah**
- Validator bersama `aturanSimpan()` di `aturan-form.ts` berisi dua aturan:
  - `jamBelumLewat`: tanggal hari ini WIB dengan jam di masa depan → "Jam kejadian belum lewat";
  - `criticalTanpaFoto` → "CRITICAL wajib minimal 1 Foto Before".
- Satu sumber, tanpa salinan logika:
  - `criticalTanpaFoto` dipakai ringkasan, skema zod `skemaLaporanBaru` (pemeriksaan tombol Simpan), dan `ubahLaporan` di server;
  - `waktuDiMasaDepan` dipakai ringkasan dan `buatLaporan`/`ubahLaporan` di server.
- Ringkasan menampilkan daftar aturan yang gagal dalam `role="status"`, dan tiap butir menuju kolomnya.
- Kolom Jam menjadi merah, dengan `aria-invalid`, teks galat singkat, dan `aria-describedby`.
- "Semua kolom wajib sudah lengkap" tidak tampil selama ada aturan gagal. Tanda centang di judul bagian juga tidak muncul.
- Dinilai ulang saat tanggal/jam/priority/foto berubah dan tiap 30 detik. Baru dinilai setelah komponen terpasang, sehingga HTML server dan klien sama.
- Mode Ubah menerima jumlah Foto Before yang sudah tersimpan (`fotoBeforeTersimpan`). Pesannya menunjuk ke halaman detail, karena foto tidak diubah dari form ini.
- Yang **tidak** berubah:
  - pemeriksaan saat Simpan (tombol tetap aktif untuk aturan jam);
  - pesan galat lama ("Waktu kejadian tidak boleh di masa depan.", "Priority CRITICAL wajib disertai minimal 1 Foto Before.", alasan di bawah tombol);
  - draf otomatis.

**Keputusan:** "sekarang" adalah jam perangkat. Perbandingannya memakai kelonggaran **5 menit** yang sudah dipakai server sejak sebelum revisi, sehingga ringkasan dan server tidak pernah berbeda pendapat. Jam 23.30 pada hari ini langsung ditandai, sedangkan jam yang hanya 1–5 menit di depan tidak, sama seperti server.

**File:** `aturan-form.ts`, `FormLaporan.tsx`, `reports/[id]/edit/page.tsx`, `validation.ts`, `services/reports.ts`.

**Uji:**
- Unit (7 uji):
  - jam di masa depan, kelonggaran, hanya tanggal hari ini, WIB vs UTC dini hari;
  - aturan CRITICAL;
  - pesan persis;
  - skema simpan memakai aturan yang sama dengan pesan lama.
- E2E:
  - jam 23.30 → ringkasan dan Jam merah sebelum Simpan, lalu Simpan tetap menampilkan pesan lama;
  - penilaian berkala (jam dimajukan 4 menit, peringatan hilang tanpa disentuh);
  - CRITICAL tanpa foto: hilang setelah foto ditambah atau priority diganti.

---

## QA

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint` | bersih, tanpa peringatan |
| `npm run build` | berhasil, build produksi ke folder terpisah (`NEXT_DIST_DIR`) |
| Uji unit (`npx vitest run`) | 22 berkas, 555 lulus, 1 dilewati (sudah dilewati sebelum revisi) |
| Playwright penuh, build produksi | 185 uji: 184 lulus pada putaran pertama; 1 (`media-perangkat`, rekam video 30 detik) gagal karena **worker browser crash** (kode 0xC0000409), bukan karena assertion. Diulang: 2/2 lulus. |
| `cari-filter.spec.ts` SRC-01 (popover multi-status) | gagal di dev server, termasuk saat perubahan Revisi 10 di-stash. **Lulus** di build produksi. Masalahnya ada di dev server, bukan di revisi ini. |
| Konsol browser | tanpa galat atau peringatan baru pada 9 halaman × 2 akun (Karyawan 390 px, Leader 1920 px): Dashboard (Semua, 7 hari, rentang), Problem Report, Arsip, My Problem (termasuk filter tugas aktif), detail, dan New Problem dengan peringatan deskripsi, tawaran target, dan aturan simpan aktif. |

**Uji otomatis yang diminta:**
- hari kalender WIB dan label Disubmit: `tanggal-hari.test.ts` + e2e 1a;
- deret harian grafik dan kesamaan jumlah titik dengan "laporan ditemukan": e2e 3 + `periode-tren.test.ts`;
- deteksi deskripsi: `aturan-form.test.ts`;
- validator form: `aturan-form.test.ts` + e2e 9;
- izin dan efek pembatalan: `permissions.test.ts`, `revisi-tahap2-batal.test.ts`, e2e 4;
- urutan "Target terdekat": e2e 5;
- validasi rentang tanggal: `periode-tren.test.ts` + e2e 10.

**Tangkapan layar:** `docs/screens/tahap2/sebelum/` dan `docs/screens/tahap2/sesudah/` masing-masing berisi 32 gambar:
- halaman: masuk, dashboard, reports, arsip, my-problem, detail, new, ubah;
- ukuran: 390×844 dan 1920×1200;
- tema: terang dan gelap.

Jam browser dikunci 13 Des 2026 10.00 WIB, akun PHM-KRY-001.

Catatan tangkapan layar:
- "ubah" dan "detail" memakai laporan OPEN pertama milik akun itu. Pada "sesudah", laporan itu dibuat oleh uji e2e di server dev, sehingga isinya berbeda dari "sebelum".
- Pada "new" dan "ubah" dengan jam dikunci, React mencatat hydration mismatch, karena tanggal server (14 Des) berbeda dari jam browser (13 Des). Ini **sudah ada sebelum revisi**: jam bawaan form dan aturan "tanggal tidak boleh melewati hari ini" dinilai dengan jam masing-masing sisi.
- Dengan jam asli, kedua halaman bersih. Penilaian aturan Revisi 9 sengaja baru dijalankan setelah komponen terpasang, jadi tidak menambah sumber mismatch.

**Halaman login identik.**
- Tidak ada berkas halaman login atau akun demo yang berubah (`git diff main..HEAD -- "src/app/(auth)"` kosong).
- Dari 4 tangkapan login, 3 sama persis byte demi byte.
- Yang ke-4 (390 gelap) berbeda paling banyak 10/255 per kanal, dan hanya pada gradien latar serta gradien tombol "Masuk". Itu pola dithering GPU per ubin. Teks, kolom, tata letak, dan panel akun demo sama persis. Pengambilan ulang dengan kode sekarang menghasilkan gambar yang sama satu sama lain.
- Perubahan CSS global hanya token `--nav-*` dan aturan fokus `.nav-bawah`, yang tidak dipakai di halaman login.

**"Tidak boleh berubah" yang diperiksa ulang:**
- SLA hari kerja priority;
- aturan minimal 10 karakter deskripsi;
- pesan galat lama saat Simpan;
- draf otomatis (uji DPR-FORM-04 lulus);
- jalur pembatalan manajer;
- KPI Overdue (177 → 177);
- Bheesa tidak diubah;
- tinggi bar bawah 65 px;
- grafik Analysis/Bheesa tanpa penjarangan titik nol;
- tanpa periode tetap "Tren 30 hari".

---

## Asumsi

1. Label Disubmit dihitung dari `createdAt`. `createdAt` di masa depan dibaca "hari ini".
2. Tanggal batal untuk data lama diambil dari Riwayat, karena `updatedAt` tidak ada di model.
3. Tugas aktif = OPEN + ON PROGRESS dan hanya bersumber MANUAL. WAITING tidak dihitung.
4. Target tersimpan yang berbeda dari hitungan otomatis dianggap manual, baik di Ubah Laporan maupun saat draf dilanjutkan.
5. Kelonggaran jam kejadian 5 menit (nilai server yang sudah ada) juga berlaku di ringkasan.
6. Periode "Semua" tetap "Tren 30 hari", dan hari yang belum tiba tidak digambar.

## Belum selesai / butuh keputusan

- **Revisi 2** (daftar akun demo di halaman login) menunggu persetujuan atasan dan tidak dikerjakan.
- **Cincin tombol "New" di mode gelap** 2,54 : 1 terhadap latar bar, di bawah 3 : 1. Tombol tetap dikenali lewat ikon (6,61 : 1) dan label. Bila cincin harus ≥ 3 : 1 sendiri, perlu dipilih warna cincin lain.
- **Hydration mismatch di `/reports/new` saat jam browser berbeda dari jam server.** Ini sudah ada sebelum revisi: form mengisi jam bawaan dari jam render. Ia hanya terlihat ketika jam browser dikunci untuk tangkapan layar "sebelum", dan tidak termasuk daftar revisi, jadi tidak diubah.
- Item yang sengaja **tidak** disentuh karena di luar daftar:
  - garis "Selesai" di grafik tren;
  - filter OVERDUE terpisah dari status;
  - penyeragaman semua definisi angka;
  - peringatan Section vs Line;
  - penjelasan aturan Arsip;
  - perbaikan data seed;
  - animasi angka KPI, pesan error, dan perapian kecil;
  - alur PIC → Kadept;
  - Bheesa dan Analysis;
  - pemetaan Jarwo;
  - poin/apresiasi;
  - ekspor.
