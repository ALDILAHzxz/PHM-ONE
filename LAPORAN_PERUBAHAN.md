# Laporan Penyempurnaan PHM-ONE

Dasar: `b4f4806`. Seluruh pekerjaan ada di commit lokal di atasnya; tidak ada
yang di-push.

## Ringkasan per fase

| Fase | Perubahan | Berkas utama | Status |
| --- | --- | --- | --- |
| 1 · Header | Gradasi merah empat titik 100°, sorotan putih radial, `sticky top-0`, berkaca saat digulir >8px (alfa 0,86 + blur 12px + bayangan, transisi 200ms, tanpa pergeseran tata letak). Header HP memakai gradasi dan perlakuan gulir yang sama. | `globals.css`, `HeaderAtas.tsx`, `Shell.tsx`, `layout/gulir.ts` | Selesai |
| 2 · Kartu KPI | Sembilan nada warna sesuai makna metrik, badge ikon bergradasi, garis aksen 3px di tepi atas, label KAPITAL + letter-spacing. Angka besar dan keterangan di bawahnya tidak diubah. Dipakai sama di Dashboard, MPR, Analysis. | `Badge.tsx`, `KpiCard.tsx`, `globals.css`, tiga halaman | Selesai |
| 3 · Logo | Pipeline satu-sumber `npm run brand:logo`: latar putih dibuang dengan flood fill, lalu dipangkas. Menghasilkan `logo-phm.png`, `logo-phm-white.png`, `icon.png`, `apple-icon.png`, `favicon.ico`. Logo dipakai di sidebar (tile putih), kartu login, cap latar login, favicon, dan splash Bheesa. | `scripts/brand-logo.mjs`, `Logo.tsx`, `public/brand/`, `src/app/icon.png` | **Sebagian** — lihat §"Tidak selesai" |
| 4 · Animasi | Satu util bersama (`useTampil`, `AngkaNaik`, `BatangTumbuh`, `Reveal`). Donat digambar melingkar dari 0°, angka tengah hitung-naik, legenda muncul berurutan; garis tren digambar kiri→kanan lalu area memudar masuk dan titik muncul berurutan; batang podium tumbuh dari 0; angka KPI hitung-naik 800ms; kartu dan tabel muncul dari bawah dengan jeda berurutan. `prefers-reduced-motion` dihormati — dan dihormati tanpa memecah hidrasi, lihat bug 12. | `ui/Animasi.tsx`, `ui/Charts.tsx`, `ui/Reveal.tsx`, `mpr/Podium.tsx` | Selesai |
| 5 · Semua fitur jalan | Sapuan 6 role × 18 halaman: nol galat konsol, nol galat server, nol HTTP 5xx. Ekspor Excel dirombak (lihat §Ekspor). Indikator "1 Issue" Next.js ditemukan penyebabnya dan ditutup. | `tests/e2e/hidrasi.spec.ts`, `app/layout.tsx`, `lib/server/excel.ts`, `api/export/*` | Selesai |
| 6 · Bheesa | Dua bug chip diperbaiki pada sumbernya. Mesin jawab lokal diperkuat: basis pengetahuan cara pakai dari halaman Bantuan/SOP, sapaan, penolakan permintaan tulis, konteks percakapan lanjutan, dan fallback yang menolong untuk pertanyaan tak dikenali. `answer(question, user)` menjadi lapisan abstraksi untuk LLM nanti. | `lib/asisten/jawab.ts`, `lib/asisten/panduan.ts`, `lib/asisten/niat/*`, `lib/asisten/server.ts` | Selesai |
| 7 · Verifikasi | Lint, typecheck, uji unit, build, dan uji e2e. Potret 1440px dan 390px, terang dan gelap. Penjaga visual otomatis untuk Fase 1–4. | `tests/e2e/revisi-visual.spec.ts`, `tests/e2e/layar/F7.json` | Selesai |

## Bug yang ditemukan dan diperbaiki

### 1. Chip rekomendasi Bheesa hilang atau tak bereaksi saat diklik (penyebab utama)

Dua bug terpisah menumpuk di gejala yang sama.

**Kunci React ganda.** Pertanyaan `"Masalah apa yang paling sering berulang bulan ini?"`
dimasukkan dua kali ke daftar chip: sekali sebagai chip "Masalah berulang" oleh
`lanjutan()`, sekali lagi lewat `CONTOH_DOMAIN['analysis']`. `Balok.tsx`
memberi kunci berdasarkan `c.kirim`, jadi React menemukan dua anak berkunci
sama, membuang salah satunya, dan chip yang terlihat di layar tidak lagi
terhubung ke penanganan kliknya. Mengenai 5 dari 6 role — semua yang punya
akses Analysis. Diperbaiki di sumbernya: `unik()` membuang duplikat sebelum
daftar dipotong, dan kuncinya diberi awalan indeks.

**Overlay layar penuh menelan klik.** Mode penuh Bheesa (`fixed inset-0
z-drawer`) tetap terbuka di atas halaman `/bheesa` sendiri, sehingga setiap
klik chip mendarat di overlay, bukan di chipnya. Diperbaiki: overlay tidak
pernah dibuka di `/bheesa` dan ditutup saat pindah halaman.

### 2. Pertanyaan cara pakai dijawab dengan angka DPR

`"Bagaimana cara membuat DPR baru?"` dijawab dengan tabel DPR, karena kata
"DPR" di dalam pertanyaannya memenangkan pemilihan domain. Pemeriksaan panduan
sekarang berjalan **sebelum** pemilihan domain, dan hanya menang bila
kalimatnya memang mengandung frasa cara-pakai **dan** ada entri basis
pengetahuan yang cocok.

### 3. Pertanyaan asing dijawab dengan data pabrik

`"Berapa harga saham hari ini?"` dijawab dengan angka DPR departemen QC: frasa
"hari ini" dianggap cukup untuk melanjutkan utas, sehingga domain `dpr` dan
filter departemen dari jawaban sebelumnya ikut terwarisi. Pewarisan konteks
sekarang menuntut dua syarat sekaligus — kalimatnya terdengar seperti lanjutan
(`KATA_LANJUT`) **dan** membawa sesuatu yang baru. Dijaga oleh uji regresi.

### 4. Tanggal ekspor Excel berupa teks

Kolom tanggal ditulis sebagai hasil `fmtWaktu`, jadi di Excel tidak bisa
diurutkan atau difilter sebagai tanggal — "29 Nov 2026" jatuh di antara "28
Des" dan "3 Jan". Sekarang ditulis sebagai nomor seri Excel dengan `numFmt`.

### 5. Purchase Order satu-satunya daftar tanpa ekspor

Ditambah `/api/export/po` berikut tombolnya.

### 6. Tiga halaman mengunduh berkas bernama sama

Dashboard, Analysis, dan Problem Report memakai rute ekspor yang sama dan
menghasilkan `DPR_<lingkup>_<periode>.xlsx` yang identik, jadi tercampur di
folder unduhan. Nama berkas sekarang ikut halaman asalnya.

### 7. Indikator "1 Issue" Next.js

Penyebabnya **bukan** kode aplikasi. Di profil browser bersih, 6 role × 18
halaman menghasilkan nol galat konsol dan indikatornya kosong; itu diukur,
bukan diduga. Yang memunculkannya: ekstensi pengisi formulir menambahkan
atribut `fdprocessedid` ke `<button>`/`<input>` sesudah HTML sampai tapi
sebelum bundel React jalan, lalu React melaporkan
*"A tree hydrated but some attributes of the server rendered HTML didn't match
the client properties"*. Dibuktikan dengan meniru ekstensinya lewat
`addInitScript`: tanpa suntikan 0 galat, dengan suntikan tepat 1 galat.

Ditutup dengan skrip pembersih atribut **khusus development** di
`src/app/layout.tsx`, dan dijaga `tests/e2e/hidrasi.spec.ts`.

### 8. Bheesa gagal menjawab tanpa jalan keluar

Saat permintaan gagal, pertanyaannya dibuang dari utas, jadi satu-satunya cara
mencoba lagi adalah mengetiknya ulang. Ditambah tombol "Coba lagi" di samping
pesannya, plus batas tunggu 15 detik di sisi klien — tanpa itu permintaan yang
menggantung membuat indikator "sedang menyiapkan jawaban" berputar tanpa akhir
dan tidak ada apa pun untuk diklik. Habis waktu dibedakan dari pembatalan oleh
pengguna: yang pertama harus dikatakan, yang kedua memang diam.

### 9. Tiga commit fase tidak bisa di-build

Enam komponen yang sudah dipakai kode ter-commit masih berstatus untracked:
`ui/Reveal.tsx`, `ui/BarV.tsx`, `layout/DrawerProfil.tsx`,
`layout/TombolTema.tsx`, `asisten/PanelKonteks.tsx`, `asisten/Splash.tsx`.
`Charts.tsx` dan `KpiCard.tsx` mengimpor `Reveal`, `HeaderAtas.tsx` mengimpor
`TombolTema` — jadi commit `a2a4aeb`, `2313aac`, dan `3bebcd3` akan gagal
di-build bila di-checkout sendiri. Ditemukan saat menyiapkan commit Fase 5 dan
diperbaiki di `f486d71`: HEAD kembali utuh, dan fase berikutnya bisa
dikembalikan satu per satu. Riwayat tiga commit itu sendiri tidak ditulis ulang.

### 10. Uji "tanpa permintaan keluar" terikat satu nomor port

`ADM-04` memastikan halaman Pengaturan tidak menghubungi apa pun di luar
aplikasi, dengan menyaring `http://localhost:3100`. Begitu portnya digeser
(`PW_PORT`, dipakai saat port 3100 dipegang server lain), seluruh 52 permintaan
lokal — termasuk bundel JS dan `/api/ringkasan` — terbaca sebagai permintaan
keluar. Penyaringnya sekarang memeriksa host, bukan nomor port.

### 11. 11.123 galat ESLint

Semuanya dari `.next-rev/` — direktori build sementara yang sudah ada di
`.gitignore` tetapi tetap dipindai ESLint. Satu baris `.next-*/**` di
`eslint.config.mjs` menghabiskan seluruhnya.

### 12. Tema gelap hilang setiap muat halaman bagi pengguna "kurangi gerak"

Yang paling serius dari seluruh tugas ini, dan baru terlihat setelah
`reducedMotion: 'reduce'` dijadikan bawaan Playwright (keputusan 13) — artinya
sebelum itu tidak ada satu pun uji yang menjalankan aplikasi sebagaimana
dialami pengguna yang menyalakan "kurangi gerak" di sistem operasinya.

Rantainya: `useGerakAman()` membaca `prefers-reduced-motion`, yang **tidak bisa
dibaca saat render di server**. Komponen di `ui/Animasi.tsx` memakai nilai itu
untuk memilih markup render pertama — `AngkaNaik` bahkan memulai state-nya di
angka akhir (`useState(diam ? nilai : 0)`) sementara server menulis `0`. Untuk
pengguna "kurangi gerak", teks render pertama di klien berbeda dari HTML
server; React 19 lalu membuang seluruh HTML server dan merender ulang pohonnya
dari nol. Render ulang itu menulis `class` di `<html>` — menghapus kelas `dark`
yang baru saja dipasang skrip di `<head>`. Akibat yang dirasakan pengguna:
**tema gelap selalu kembali terang setiap halaman dimuat**, ditambah tiga galat
React #418 di konsol tiap kunjungan Dashboard.

Diperbaiki pada sumbernya, bukan dengan menekan peringatannya:

- `useGerakAman()` sekarang mengembalikan `false` sampai komponen terpasang,
  jadi render pertama di klien selalu identik dengan HTML server. Media query-nya
  dipakai sesudah itu, dan komponen melompat ke keadaan akhir tanpa gerak.
- `AngkaNaik` merender **angka akhir** di render pertama, sama seperti server.
  Nol dipasang di `useLayoutEffect` — sebelum frame pertama dilukis — jadi
  hitung-naik tetap terlihat penuh, dan pengguna "kurangi gerak" tidak pernah
  melihat angka 0 berkelip.

Dijaga lima uji yang sebelumnya gagal: dua di `hidrasi.spec.ts` (nol galat
konsol, juga saat ekstensi pengisi formulir ikut menyentuh DOM),
`kerangka.spec.ts` (tema bertahan setelah muat ulang), `pelengkap.spec.ts`
UI-06 (ukuran Besar + gelap bertahan), dan `bheesa.spec.ts` BHS-03 (wajah
Bheesa di mode Besar/gelap).

### 13. NOTIF-02 menguji panel notifikasi yang sudah tidak ada

Uji itu mengklik lonceng sebagai `button` lalu menunggu `dialog` "Notifikasi".
Lonceng sudah lama menjadi `Link` ke `/notifikasi` dan panel sampingnya
dihapus (REV-A6, ada komentarnya di `HeaderAtas.tsx`) — uji ini tidak pernah
diperbarui, jadi ia habis di timeout 60 detik tanpa pernah menemukan
tombolnya. Fiturnya sendiri sehat. Uji ditulis ulang mengikuti rancangan yang
berlaku: lonceng membawa jumlah belum-dibaca di nama aksesibelnya, halaman
mengelompokkan per waktu, tiap item menuliskan alasannya (`data-alasan`), dan
"Tandai semua dibaca" berganti menjadi "Tidak ada notifikasi baru" yang mati.

### 14. HELP-01 gagal berganti-ganti korban di tiap jalannya

Sepuluh uji tur dibuka dengan `if (!(await tur.isVisible()))` — sekali baca,
tanpa tunggu. Tur dimulai dari `useEffect` saat komponennya terpasang, jadi
pembacaan itu bisa mendahuluinya: tesnya menyimpulkan "tur tidak muncul", pergi
ke Bantuan, lalu lapisan tur menyusul terpasang di sana dan menutupi tombol
"Ulangi tur" yang sedang diklik — 60 detik habis di retry. Yang membuatnya
berganti-ganti korban: tanda "tur selesai" tersimpan di server dan dipakai
bersama seluruh suite, jadi role mana yang masih punya tur otomatis bergantung
pada urutan jalannya. Tiga jalan penuh, tiga daftar korban berbeda, satu pun
bukan kesalahan aplikasi.

Sekarang kesepuluh uji selalu mematikan tur otomatis dulu (`masuk` bawaan) lalu
memulainya dari Bantuan — tidak ada lagi balapan. Munculnya sendiri tetap
diuji, tapi di satu uji terpisah dengan `PHM-KRY-005` (NIK yang tidak dipakai
tes lain, jadi tandanya pasti masih kosong) dan dengan `expect().toBeVisible()`
yang menunggu, bukan `isVisible()` yang membaca sekali.

## Ekspor Excel

Enam tempat sekarang mengekspor: Dashboard, Problem Report, Analysis (rute
`reports` yang sama, nama berkas berbeda), MPR, Purchase Order, dan Audit log.
Tiap berkas: judul kolom berbahasa Indonesia, lebar kolom 10–60 karakter,
baris judul dibekukan + autofilter, sel tanggal sungguhan, dan isi mengikuti
filter yang sedang aktif di layar — seluruh hasil, bukan halaman yang terlihat.

Nomor seri Excel dihitung sendiri (`seriExcel`), tidak diserahkan ke objek
`Date`: sel tanggal xlsx berisi angka tanpa zona waktu, jadi menyerahkan
konversinya ke pustaka berarti hasil ekspor ikut bergeser bersama zona waktu
mesin yang menjalankannya. Tanggal tanpa jam dibaca tengah hari WIB, sama
seperti `keDate` di `format.ts`, supaya tidak pernah tergeser sehari.

Nama berkas: `PHM-ONE_Dashboard_Semua-Departemen_2026-11-01_2026-11-30.xlsx`,
`PHM-ONE_MPR_Semua-Departemen_2026-11.xlsx`,
`PHM-ONE_Purchase-Order_semua-periode.xlsx`, `PHM-ONE_Audit_2026-12-09.xlsx`.

## Keputusan yang diambil sendiri

1. `logo-phm-asli.png` tidak ada di repositori — pipeline tetap dibangun sesuai
   spesifikasi dan dijalankan terhadap `logo-phm.png` yang sudah ada; tidak ada
   logo yang digambar ulang.
2. `NadaKpi` dipisah dari `NadaBadge`: `total`/`hariini`/`bulanini` bukan status
   laporan, jadi tidak pantas masuk daftar nada badge status.
3. MPR dan Analysis memetakan nada ke makna metriknya sendiri (median tanggap →
   cyan, median selesai → oranye), bukan meniru urutan Dashboard.
4. Header HP ikut merah. Awalnya dibiarkan navy karena di HP header itu berdiri
   menggantikan sidebar; potret 390px menunjukkan akibatnya — di layar HP tidak
   ada merah sama sekali, padahal Fase 1 meminta gradasi itu "di semua halaman
   yang memakai header". Navy tetap hidup di laci menu, yang memang sidebar.
5. `apple-icon.png` dibuat di atas tile putih, bukan transparan, karena iOS
   mengabaikan alfa dan akan menampilkannya di atas kotak hitam.
6. Pewarisan konteks percakapan Bheesa menuntut kata pemicu lanjutan
   (`KATA_LANJUT`), bukan hanya "ada yang baru" — tanpa itu pertanyaan asing
   ikut terwarisi (bug #3).
7. `AMBANG_KATA_KABUR = 3`: kata tanya telanjang ("bagaimana", "berapa")
   dianggap pertanyaan PHM yang kabur hanya dalam kalimat ≤3 kata, supaya
   "bagaimana kondisinya" tetap dikenali tetapi "Cuaca Jakarta besok bagaimana?"
   tidak.
8. Indikator "1 Issue" ditutup dengan skrip pembersih atribut dev-only, bukan
   dengan menyebar `suppressHydrationWarning` seperti saran spesifikasi: tidak
   ada komponen input bersama di proyek ini, jadi menekan peringatannya berarti
   menambah prop itu di ~70 tempat render — dan penekanan yang tidak lengkap
   tidak menghilangkan peringatannya sama sekali, karena React melaporkan satu
   galat untuk seluruh pohon.
9. Rute ekspor `reports` menerima `?asal=` untuk menamai berkasnya, bukan
   dipecah menjadi tiga rute: datanya dan ruang lingkupnya identik, hanya
   namanya yang perlu berbeda.
10. Ekspor PO dijaga `po.view` (izin yang sama dengan halaman daftarnya), bukan
    `report.export`: isinya data PO, bukan data laporan.
11. Berkas untracked dilengkapi lewat satu commit baru (`f486d71`), bukan dengan
    menulis ulang riwayat tiga commit yang terdampak: menulis ulang riwayat
    lokal yang sudah dipakai sebagai titik kembali lebih berisiko daripada
    manfaatnya, dan HEAD yang utuh sudah cukup untuk aturan "setiap fase bisa
    dikembalikan".
12. Sapuan klik dipersempit setelah KARYAWAN dan PIMPINAN bersih: keduanya
    bersama-sama sudah mencakup semua halaman kecuali `/admin/*`, jadi sisa
    anggaran waktu dipakai untuk halaman yang benar-benar belum tersentuh.
13. `reducedMotion: 'reduce'` menjadi bawaan Playwright. Fase 4 membuat angka
    KPI naik dari 0, jadi tes yang membaca angka bisa menangkapnya di tengah
    hitungan — dan menunggu "angkanya berhenti berubah" tidak menolong, karena
    sebelum animasinya mulai angkanya juga diam di 0. Satu blok
    `test.use({ reducedMotion: 'no-preference' })` tetap menguji animasinya.
    Keputusan ini yang akhirnya membongkar bug 12 — sebelumnya tidak ada satu
    pun uji yang menjalankan aplikasi dengan "kurangi gerak" menyala.
14. NOTIF-02 dan HELP-01 diperbaiki mengikuti rancangan yang **sedang berlaku**
    (lonceng sebagai tautan; tur dimulai dari Bantuan), bukan dengan
    mengembalikan panel notifikasi atau melonggarkan assertion-nya sampai
    hijau. Yang hilang dari cakupan uji karena itu — tur yang muncul sendiri
    saat login pertama — diganti satu uji baru, bukan dibiarkan kosong.

## Catatan yang sengaja dibiarkan

**Sidebar berkedip sekejap saat muat halaman penuh.** Pilihan "ciut" disimpan
di `localStorage` dan dibaca sesudah hidrasi, jadi sidebar sempat terlihat
lebar sebelum menciut. Pilihannya sendiri bertahan dengan benar (diuji di
`tests/e2e/kerangka.spec.ts`). Memperbaikinya berarti memindahkan lebar sidebar
dari state React ke atribut `<html>` seperti tema dan ukuran teks — mengubah
tata letak kerangka aplikasi, di luar cakupan "perbaiki yang error atau tidak
bereaksi". Dicatat di sini, bukan dikerjakan diam-diam.

**"Top kategori" terpotong di layar 390px.** Lima batang tidak muat di lebar
ponsel, jadi batang kelima terpotong di tepi kartu. Datanya tidak hilang:
daftarnya memang `overflow-x-auto` dan bisa digeser — yang membuatnya *terlihat*
terpotong adalah `tanpa-gulir`, kelas yang sengaja menyembunyikan batang
gulirnya (REV-B2). Mengubahnya berarti mengubah keputusan desain grafik itu,
bukan memperbaiki kerusakan.

**Header ikut tergambar di tengah potret halaman penuh.** Header `sticky` dan
tombol apung Bheesa `fixed`; pada `fullPage: true` Playwright menggambarnya di
posisi viewport, jadi keduanya muncul menimpa isi di tengah gambar. Artefak
potret, bukan tampilan yang dilihat pengguna — terlihat jelas bila dibandingkan
dengan potret `dashboard-tergulir` yang tidak penuh.

## Hasil uji

Semua dijalankan terhadap build produksi (`NEXT_DIST_DIR=.next-rev npm run build`
lalu `next start`), bukan dev server.

| Gerbang | Perintah | Hasil |
| --- | --- | --- |
| Typecheck | `npx tsc --noEmit` | Bersih |
| Lint | `npm run lint` | Bersih, 0 peringatan |
| Uji unit | `npm test -- run` | **18 berkas, 490 lulus + 1 dilewati** (3,3 dtk) |
| Build | `npm run build` | **35/35 halaman**, tanpa galat |
| Uji e2e | `npx playwright test` | **152 lulus, 0 gagal** (10,6 mnt) |
| Potret Fase 7 | `SHOT=F7 npx playwright test layar` | 26 potret (13 layar × 390px dan 1440px) |

**Bank pertanyaan Bheesa** (`tests/bheesa-questions.ts`): 62 pertanyaan × 6 akun
(satu per role, plus Leader Purchasing karena PO-nya terpisah) = 372 jawaban,
ditambah seluruh chip sambutan per domain, 7 chip lanjutan × 6 akun, setiap
chip tindak lanjut yang muncul di jawaban, dan seluruh perintah garis miring.
Semuanya harus menghasilkan jawaban sah tanpa kebocoran lintas-role —
`tests/unit/bheesa-pertanyaan.test.ts`, 30 uji.

**Potret yang diperiksa satu per satu** (bukan hanya disimpan): `/masuk`,
`/dashboard` (termasuk keadaan tergulir), `/mpr`, `/analysis`, `/bheesa`,
`/purchasing/po` — masing-masing 390px dan 1440px, terang dan gelap. Yang
dicocokkan: gradasi merah header di kedua lebar, header berkaca saat digulir,
sembilan warna kartu KPI yang berbeda, label KAPITAL, logo dari berkas PNG, dan
seluruh grafik tergambar penuh.

## Tidak selesai

**Logo asli (Fase 3).** Spesifikasi menyebut satu sumber
`public/brand/logo-phm-asli.png` dan melarang menggambar ulang. Berkas itu
tidak ada di repositori dan tidak bisa dibuat tanpa melanggar larangannya.
Yang dikerjakan: pipeline `npm run brand:logo` dibangun lengkap sesuai
spesifikasi (buang latar putih dengan flood fill, pangkas, turunkan silhouette
putih, favicon, dan ikon aplikasi), lalu dijalankan terhadap `logo-phm.png`
yang sudah ada di repositori. `public/brand/README.md` mencatat aturan
satu-sumber dan berkas yang belum ada. Begitu `logo-phm-asli.png` dimasukkan,
satu perintah `npm run brand:logo` memperbarui seluruh turunannya tanpa
perubahan kode.
