# Changelog perbaikan — revisi narasumber 2026-12

Cabang: `fix/revisi-narasumber-2026-12` (dari `main` 2819a1a). Belum di-push.
Rujukan: dokumen revisi narasumber (bagian 3–9).
Tangkapan layar: `docs/screens/sebelum/` dan `docs/screens/sesudah/`.

| Commit | Tugas | Status |
| --- | --- | --- |
| b8699a1 | Persiapan: tangkapan layar "sebelum" | selesai |
| a54d225 | 1. Logo asli | selesai |
| 5d4637d | 2. Label prioritas | selesai |
| 5769ea3 | 3. Teks umur Problem Report | selesai |
| aee8611 | 4. Chart putus-putus | selesai |
| 0f97319 | 5. Chatbot Bheesa | selesai, **Tingkat 2** |
| c0d8d6f | QA akhir + changelog | selesai |

Hanya repositori PHM-ONE yang diubah. phmlaporanharian.tech dan
phmjarwo-dasbor.netlify.app tidak disentuh.

---

## 1. Logo asli (a54d225)

**Akar masalah.** Aplikasi memakai logo buatan ulang ("C+HM" di `logo-phm.png`
dan komponen `Logo.tsx`), bukan berkas logo PHM. Pola di latar halaman masuk
adalah kelas CSS `.cap-logo`, bukan logo. Favicon dibuat dari PNG lama. Ada juga
bug lama: `src/middleware.ts` mengalihkan `/icon.png`, `/apple-icon.png`, dan
`/favicon.ico` ke `/masuk` untuk pengguna yang belum masuk (307), sehingga
favicon di halaman masuk tidak pernah tampil.

**Perbaikan.**
- `public/brand/logo-phm.svg`, `logo-phm-white.svg`, `logo-phm.png` disalin
  byte-identik dari aset logo yang diberikan (hash diverifikasi). `logo-phm-white.png` lama
  dihapus.
- `PhmLogo` (varian warna/putih, opsi `tile` putih untuk latar gelap) dan
  `LoginWatermark` (pola logo putih, `aria-hidden`, `pointer-events: none`;
  lihat "Putaran kedua" di bawah) dipakai di halaman masuk, ganti sandi, sidebar,
  header ponsel, Bheesa layar penuh, dan surat PO.
- `scripts/brand-logo.mjs` membuat `src/app/icon.svg` (metadata C2PA dibuang),
  `src/app/apple-icon.png` (180 px, tile putih), dan `public/favicon.ico`
  (16/32/48) dari `public/brand/logo-phm.svg`. Skrip ini tidak pernah menulis
  ke `public/brand/`.
- Matcher middleware mengecualikan berkas ikon dan `/brand/`. Sesudahnya
  semua ikon menjawab 200 tanpa sesi.

**Berkas.** `public/brand/*`, `public/favicon.ico`, `scripts/brand-logo.mjs`,
`src/app/icon.svg` (baru), `src/app/apple-icon.png`, `src/app/icon.png`
(dihapus), `src/app/(auth)/masuk/page.tsx`, `src/app/(auth)/ganti-sandi/page.tsx`,
`src/app/globals.css`, `src/components/brand/PhmLogo.tsx` (baru),
`src/components/brand/LoginWatermark.tsx` (baru),
`src/components/layout/Logo.tsx` (dihapus), `src/components/layout/Shell.tsx`,
`src/components/asisten/LayarPenuh.tsx`, `src/components/po/SuratPo.tsx`,
`src/middleware.ts`, `tests/e2e/revisi-visual.spec.ts`.

**Bukti.** `sesudah/masuk-1920.png`, `masuk-390.png`, `logo-kartu-zoom.png`,
`shell-1440.png`, `shell-390.png`, `sidebar-1440.png`. Logo kartu 112×107 px
(1920) dan 96×92 px (390), tidak gepeng.

## 2. Label prioritas (5d4637d)

**Akar masalah.** `PriorityBadge` memakai nada status yang lembut (latar pastel
1,12–1,17:1 terhadap kartu putih), sehingga label tidak terlihat tegas.
MEDIUM memakai biru yang sama dengan status OPEN dan tidak punya ikon, jadi
prioritas dan status mudah tertukar. Filter, form, dan chip Bheesa memakai
penanda yang berbeda-beda.

**Perbaikan.** Token `--prio-*` (terang dan gelap) di `globals.css`, kelas
`.prio-badge--{critical,high,medium,low}`. Satu komponen
`src/components/ui/PriorityBadge.tsx` (ikon per tingkat, titik berdenyut
hanya pada CRITICAL, `data-prioritas`), dan `TandaPrioritas` untuk filter dan
form. Animasi hanya hover naik 1 px + denyut titik 2,4 s. Keduanya mati saat
`prefers-reduced-motion` dan saat dicetak. `Badge.tsx` mengekspor ulang
komponen baru supaya impor lama tetap berlaku.

**Kontras (WCAG 2.x), sebelum → sesudah**

| Tingkat | Teks sebelum (pada latar pastel) | Latar label vs kartu sebelum | Teks sesudah | Latar label vs kartu sesudah |
| --- | --- | --- | --- | --- |
| CRITICAL | #B32B2B / #FDECEB 5,57:1 | 1,14:1 | putih / #B91C1C 6,47:1 | 6,47:1 |
| HIGH | #8C5207 / #FBF1E0 5,64:1 | 1,12:1 | putih / #C2410C 5,18:1 | 5,18:1 |
| MEDIUM | #2B49AE / #E8EDFD 6,74:1 (biru = warna status OPEN) | 1,17:1 | #3B2A00 / #FACC15 9,04:1; bingkai #B45309 5,02:1 | 1,53:1 (diperjelas bingkai 1,5 px #B45309) |
| LOW | #4C5370 / #EEF0F7 6,64:1 | 1,14:1 | putih / #15803D 5,02:1 | 5,02:1 |

Tema gelap (latar kartu #182055): CRITICAL #450A0A/#F87171 5,84:1; HIGH
#431407/#FB923C 6,92:1; MEDIUM #3B2A00/#FACC15 9,04:1 (#FACC15 vs kartu
9,96:1); LOW #052E16/#4ADE80 8,55:1.

**Berkas.** `src/app/globals.css`, `src/components/ui/PriorityBadge.tsx` (baru),
`src/components/ui/Badge.tsx`, `src/components/ui/SearchFilterBar.tsx`,
`src/components/reports/FormLaporan.tsx`, `src/components/asisten/Balok.tsx`.

**Bukti.** `sesudah/prioritas-reports-1440.png`, `-gelap-1440.png`,
`-detail-1440.png`, `-filter-1440.png`, `prioritas-form.png`. Warna terhitung di
peramban cocok dengan token; tinggi label 24 px.

## 3. Teks umur Problem Report (5769ea3)

**Akar masalah.** Teks "umur X hari" memakai `text-muted-foreground` (#5A6180),
yang di atas baris tabel yang di-hover (#E7ECFC) turun ke 5,15:1 dan tampak
pudar. Teks itu juga tidak menyebut tanggal pastinya.

**Perbaikan.** Token `--text-meta` (#4D5576 terang, #BCC4E8 gelap) dan warna
Tailwind `meta-fg`. Komponen `RelativeTime` merender `<time dateTime>` dengan
`title` tanggal pasti ("Dilaporkan 11 Sep 2026, 16.09 WIB"). Dipakai di daftar
desktop, kolom Aging, kartu ponsel, dan detail laporan. Ukuran teks tidak
berubah (14 px), jadi tata letak tidak melonjak.

**Kontras, sebelum → sesudah**

| Latar | Sebelum (#5A6180) | Sesudah (#4D5576) |
| --- | --- | --- |
| Kartu putih #FFFFFF | 6,08:1 | 7,30:1 |
| Baris hover/aksen #E7ECFC | 5,15:1 | 6,19:1 |
| Tema gelap, kartu #182055 | 7,24:1 (#A8B1DA) | 8,86:1 (#BCC4E8) |

**Berkas.** `src/app/globals.css`, `tailwind.config.ts`,
`src/components/ui/RelativeTime.tsx` (baru),
`src/components/reports/ReportList.tsx`, `src/app/(app)/reports/[id]/page.tsx`.

**Bukti.** `sesudah/umur-reports-1280.png`, `umur-tabel-1280.png`,
`umur-kartu-390.png`, `umur-my-problem-390.png`. Terukur di peramban:
rgb(77, 85, 118), 14 px, opacity efektif 1.

## 4. Chart putus-putus (aee8611)

**Akar masalah (dibuktikan di dev, Edge, 1440 px).** Garis tren (`Garis` di
`Charts.tsx`) digambar dengan `pathLength="1"` + `stroke-dasharray="1 1"` +
`stroke-dashoffset`, dan pola itu **tetap terpasang** sesudah animasi. Garisnya
juga memakai `vector-effect: non-scaling-stroke` di SVG
`preserveAspectRatio="none"`. Chromium lalu menghitung panjang pola di ruang
layar, sementara `pathLength` dinormalkan di ruang SVG (panjang nyata 570 px
dianggap 1). Akibatnya hanya sebagian garis yang tergambar dan sisanya celah;
panjang celah berubah setiap kali lebar grafik berubah (resize, sidebar
dilipat). Lihat `sebelum/chart-tren-zoom.png`: garis berhenti sekitar 27 Nov,
titik-titik sesudahnya melayang. Donat memakai `stroke-dasharray` per irisan
dengan keliling 263,89 hasil hitungan, sedangkan Chromium mengukur 263,47.

**Perbaikan.**
- `src/components/ui/ChartShell.tsx` (baru): pembungkus untuk semua grafik.
  Fasenya `tunggu → jalan → selesai`, berjalan sekali per pemasangan saat
  grafik pertama terlihat, selama 750 ms, dan menghormati
  `prefers-reduced-motion`. Render pertama sama dengan HTML server, jadi tidak
  ada galat hidrasi. Atribut `data-grafik` memperlihatkan fasenya.
- Garis: tanpa `pathLength`/`dasharray`. Garis, area, dan titik selalu utuh,
  dan animasinya hanya tirai `clip-path` kiri→kanan yang dicabut sesudah
  selesai.
- Donat: irisan berupa bidang `<path>` terisi, disapu `mask: conic-gradient`
  (`@property --sapu`) yang juga dicabut sesudah selesai. Angka tengah
  dipasang statis saat selesai supaya tidak tertinggal di 0.
- BarH, BarV, dan Podium MPR: batang berukuran akhir sejak render pertama,
  dibuka dengan `clip-path`, lalu statis.

**Uji regresi.** `tests/e2e/chart-tidak-putus.spec.ts` (gerak menyala):
memeriksa bahwa tidak ada `stroke-dasharray` ≠ `none` pada elemen data, dan
tidak ada `clip-path`/`mask` tersisa sesudah ±2,5 s; sesudah resize ke
1024 px dan 390 px; sesudah pindah ke `/reports` lalu kembali; juga di
`/analysis` dan `/mpr`. Tes FASE 4 di `revisi-visual.spec.ts` disesuaikan ke
implementasi baru.

**Diverifikasi** di `npm run dev` (port 3005) dan build produksi
(`next build` + `next start`).

**Berkas.** `src/components/ui/ChartShell.tsx` (baru),
`src/components/ui/Charts.tsx`, `src/components/ui/BarV.tsx`,
`src/components/ui/Animasi.tsx`, `src/components/mpr/Podium.tsx`,
`src/app/globals.css`, `tests/e2e/chart-tidak-putus.spec.ts` (baru),
`tests/e2e/revisi-visual.spec.ts`.

**Bukti.** `sesudah/chart-tren-zoom-1440.png` dan `-390.png` (garis utuh
sampai 12 Des), `chart-dashboard-*.png`, `chart-dashboard-resize-*.png`,
`chart-tengah-animasi-*.png` (bingkai di tengah animasi), `chart-mpr-1440.png`,
`chart-donat-390.png`.

## 5. Chatbot Bheesa (0f97319) — tingkat yang dicapai: **2**

**Reproduksi.** Di lokal, halaman tidak dimuat ulang (`window.__marker`
bertahan, semua `/api/bheesa` 200). Gejala "tidak jelas / tidak muncul apa-apa
/ seperti ke-reload" ternyata berasal dari beberapa penyebab:

1. Chip tidak dimatikan selama jawaban disiapkan. Klik kedua ditolak `kirim()`
   tanpa tanda apa pun, sehingga terasa "tidak muncul apa-apa".
2. Chip sambutan "Apa saja yang bisa ditanyakan?" mengirim `/bantuan`,
   sehingga gelembung pengguna berbunyi perintah mentah.
3. Gulir otomatis selalu ke dasar. Pada jawaban panjang, yang terlihat hanya
   blok sumber dan chip, bukan awal jawabannya ("tidak jelas").
   `scrollIntoView` juga menggeser panel tetap di ponsel sehingga kepala
   panel (judul, tombol Tutup) keluar layar.
4. Respons 401 memanggil `window.location.assign('/masuk…')`. Ini muat ulang
   sungguhan, dan percakapan hilang. Inilah kandidat terkuat untuk "ke-reload"
   di Vercel saat sesi habis.
5. "siapa presiden indonesia?" (3 kata + kata tanya) dijawab "Pertanyaannya
   bisa menunjuk beberapa modul…", seolah Bheesa bisa menjawabnya.
6. Penyimpanan riwayat (sessionStorage) berjalan di dalam updater `setUtas`.
   Di Strict Mode efek samping itu berjalan dua kali.

**Perbaikan Tingkat 1.**
- `src/lib/asisten/chip.ts`: chip sebagai data `{ id, label, prompt }`.
  Semua chip (sambutan, lanjutan, klarifikasi) memanggil `kirim()` yang sama
  dengan kolom ketik. Gelembung pengguna menampilkan label chip.
- Chip `type="button"`, `data-chip`, dan `disabled` selama proses (konteks
  `SibukChip`).
- Alur: gelembung pengguna seketika → indikator memuat bertahap → jawaban.
- Gulir: ke dasar saat bertanya, ke awal putaran saat jawaban tiba, dan hanya
  wadah gulir terdekat yang digeser.
- 401: pesan ramah + tautan "Masuk ulang", tanpa pindah halaman paksa.
  Galat lain tetap memakai pesan ramah + "Coba lagi".
- Di luar lingkup: "Maaf, saya belum bisa menjawab pertanyaan itu." +
  penjelasan + 3–4 chip saran + tautan halaman.
- Percakapan bertahan saat panel ditutup/dibuka; riwayat disimpan di efek
  (tidak dobel).
- Sudah ada sebelumnya dan diverifikasi: sapaan awal, Enter kirim /
  Shift+Enter baris baru, input kosong tidak bisa dikirim, tampilan ponsel.
  Ikut diperbaiki: sapaan dulu berbunyi "Halo Ir.." untuk nama bergelar.

**Tingkat 2 (tercapai, sebagian besar sudah ada dan kini diverifikasi).**
Jawaban hanya berasal dari fungsi data (`lib/asisten/server.ts` +
registri alat). Tidak ada angka karangan. Setiap chip punya niat yang
menjawabnya, dan ini dijaga `tests/unit/bheesa-pertanyaan.test.ts` untuk setiap
role demo. Chip lanjutan kontekstual dan pertanyaan susulan ("kalau bulan
lalu?") mewarisi modul/periode/departemen. Contoh di dokumen yang datanya
**tidak ada** di prototipe (penjualan) dijawab "belum tersedia" tanpa angka.
Contoh yang ambigu ("karyawan terbaik", "rusak") ditanya ukurannya dulu, bukan
ditebak.

**Tingkat 3: tidak dikerjakan.** Proyek tidak punya kunci API model bahasa
maupun dependensinya. Sesuai aturan, tidak ada layanan berbayar atau
dependensi baru yang ditambahkan.

**Berkas.** `src/lib/asisten/chip.ts` (baru), `src/lib/asisten/niat/parse.ts`,
`src/lib/asisten/niat/sinonim.ts`, `src/lib/asisten/server.ts`,
`src/lib/asisten/jawab.ts`, `src/lib/asisten/jawaban.ts`, `src/lib/format.ts`,
`src/components/asisten/{Balok,Percakapan,konteks,Bheesa,Halaman,LayarPenuh}.tsx`,
`tests/unit/bheesa-niat.test.ts`, `tests/unit/bheesa-pertanyaan.test.ts`,
`tests/e2e/bheesa-chip.spec.ts` (baru).

**Bukti.** `tests/e2e/bheesa-chip.spec.ts` menguji setiap chip sambutan di
percakapan baru (respons ditahan 800 ms untuk mengamati chip mati), chip
lanjutan, `window.__marker`, pertanyaan di luar lingkup, tutup-buka panel, dan
401. Skrip diagnosis di dev: 37/37 pemeriksaan lulus di 1440 px dan di 390 px.
Tangkapan layar: `sesudah/bheesa-sambutan-*.png`,
`bheesa-jawaban-chip-*.png`, `bheesa-lanjutan-*.png`,
`bheesa-luar-lingkup-*.png`.

---

## QA akhir

Dijalankan pada 12 Des 2026 di cabang ini (Windows 11, Node 24, Edge).

| Pemeriksaan | Hasil |
| --- | --- |
| `npm run lint` | lulus, 0 masalah |
| `npm run typecheck` | lulus |
| `npm test` (vitest) | 18 berkas, 496 lulus, 1 dilewati (sudah dilewati sebelumnya) |
| `npm run build` | lulus |
| `npx playwright test` (seluruh e2e, build produksi) | **157 lulus**, 0 gagal (12,9 menit) |
| Konsol peramban, 1920×1200 dan 390×844: masuk, dashboard, reports, my-problem, mpr, analysis, detail laporan | tidak ada galat atau peringatan baru; tidak ada gulir horizontal |

Tangkapan layar QA: `sesudah/qa-*-1920.png` dan `sesudah/qa-*-390.png`.

Catatan lingkungan: server `next dev` milik Anda di port 3000 tidak saya
hentikan. Verifikasi dev memakai server terpisah di port 3005 dengan
`NEXT_DIST_DIR=.next-agent`, dan build produksi memakai
`NEXT_DIST_DIR=.next-prod` supaya `.next` milik server Anda tidak tertimpa.
Keduanya sudah ada di `.gitignore` (`.next-*/`). Perubahan otomatis Next pada
`next-env.d.ts` dan `tsconfig.json` akibat folder build itu dikembalikan dan
tidak di-commit.

---

## Keputusan yang saya ambil (asumsi aman)

1. **"nyaruin" dibaca "naikin" kontras sedikit** (sesuai dokumen §8.3). Nilai
   #5B6678 dari dokumen **ditolak** karena justru menurunkan kontras (5,81:1 <
   6,08:1 yang sudah ada). Dipakai #4D5576 (7,30:1).
2. **Logo di latar gelap** (sidebar, header) memakai logo berwarna di atas tile
   putih, bukan varian putih. Varian putih dipakai untuk pola latar halaman
   masuk, sesuai spesifikasi.
3. **Aset logo** adalah hasil *trace* (SVG memuat metadata C2PA), bukan vektor
   resmi. Dipakai apa adanya sesuai dokumen. Favicon dibuat dari SVG itu.
4. **Tingkat prioritas** = CRITICAL / HIGH / MEDIUM / LOW, sesuai data yang
   ada. Tidak ada grafik prioritas di aplikasi, jadi token prioritas belum
   dipakai oleh chart.
5. **Pilihan `<select>` native** (mis. di AksiSosial) tidak bisa menampilkan
   ikon. Di sana label prioritas tetap berupa teks.
6. **Keadaan memuat daftar** (`html[data-memuat]` membuat daftar redup 60%
   saat pindah filter) dibiarkan. Itu indikator memuat yang disengaja, bukan
   teks umur yang pudar.
7. **Tes yang diubah karena perilakunya memang diubah:**
   `bheesa-niat.test.ts` dulu mengharapkan "cuaca besok bagaimana" dijawab
   klarifikasi modul; kini mengharapkan fallback jujur. Tes logo dan FASE 4
   di `revisi-visual.spec.ts` disesuaikan ke berkas logo asli dan ke
   implementasi grafik baru.
8. **Bug lama yang ikut diperbaiki karena menghalangi tugas:** middleware
   mengalihkan favicon/ikon ke `/masuk`; sapaan "Halo Ir..".
9. **Riwayat sebelumnya** di `LAPORAN_PERUBAHAN.md` yang menyebut logo lama dan
   dasharray dibiarkan apa adanya, karena berkas itu catatan sejarah.

## Belum selesai / perlu keputusan Anda

1. **Vektor logo resmi.** Bila PHM punya berkas resmi, cukup ganti tiga berkas
   di `public/brand/` lalu jalankan `npm run brand:logo`.
2. **Uji di Vercel.** Gejala "ke-reload" tidak bisa direproduksi di lokal.
   Penyebab terkuat (pengalihan paksa saat 401) sudah dihilangkan, tetapi
   perlu dikonfirmasi di deployment sesudah cabang ini di-merge. Cabang belum
   di-push.
3. **Tingkat 3 chatbot** (model bahasa) butuh keputusan soal penyedia, biaya,
   dan kunci API. Tidak dikerjakan.
4. **Warna MEDIUM** kuning #FACC15 hanya 1,53:1 terhadap kartu putih (teksnya
   9,04:1, bingkainya 5,02:1). Bila diinginkan label yang lebih gelap, ganti
   `--prio-medium-bg` saja.
5. Berkas yang **tidak** saya sentuh dan tidak saya commit: penghapusan
   `CLAUDE.md` dan `DESIGN-PHM-REFERENSI.md`, dan
   `PRD-perbaikan-blackbox.md`. Semuanya sudah ada di working tree sebelum
   pekerjaan ini dimulai.

---

## Putaran kedua (masukan sesudah peninjauan)

1. **Pola logo di latar halaman masuk dibuat rapi.** Tujuh logo besar yang
   diputar −14° s.d. +10° dengan ukuran berbeda terasa berantakan. Sekarang
   `LoginWatermark` memakai `<pattern>` SVG: logo putih 80 px, tegak, satu
   ukuran, disusun selang-seling seperti bata (petak 320×260 px), opasitas
   tunggal 0,05. Pola berulang sendiri mengikuti ukuran layar. Tes FASE 3 di
   `revisi-visual.spec.ts` kini memastikan pola memakai logo asli, semua logo
   berukuran sama, tanpa rotasi, dengan opasitas 0,05–0,08. Bukti:
   `sesudah/masuk-pola-rapi-1920.png` dan `masuk-pola-rapi-390.png`.
