# PLAN — Asisten Analitik PHM One Proto

Rencana eksekusi Fase 1–5 dari `SPEC_ASISTEN_ANALITIK_PHM_FINAL.md` §A10.
Dasar temuan: [`AUDIT.md`](AUDIT.md). **Menunggu persetujuan sebelum Fase 1.**

---

## 0. Prinsip yang menentukan seluruh rencana

**Pakai ulang, jangan bangun ulang.** Audit menemukan bahwa otorisasi tingkat
baris, periode, dan hampir semua agregasi yang diminta §A3 **sudah ada** di
`src/lib/data/repositories/*`, `src/lib/analysis.ts`, dan `src/lib/mpr/index.ts`.

Konsekuensinya, aturan yang saya pegang:

1. **Tool asisten tidak pernah memanggil `db()` langsung.** Selalu lewat
   repository yang menerima `user`, supaya `dalamLingkup()` ikut jalan. Ini
   terjemahan §A11 "tanpa SQL bebas" ke arsitektur yang tidak punya SQL.
2. **Angka asisten wajib identik dengan layar sumber.** Cara paling murah untuk
   menjaminnya adalah memanggil fungsi yang sama dengan yang dipakai halaman,
   bukan menulis agregasi kedua. Ini sekaligus memenuhi §A9.1.
3. **Tidak ada definisi metrik baru.** Metric catalog `demo-1` **mengutip** kode
   yang ada (`tervalidasi`, `isOverdue`, `MIN_PROBLEM`, `agingHari`) dan
   menyebut berkas + barisnya, bukan merumuskan ulang.
4. **Satu arah ketergantungan.** Modul asisten boleh mengimpor repository; tidak
   ada satu pun berkas yang sudah ada yang mengimpor modul asisten, kecuali dua
   titik sambung yang disebut Fase 4. Itu yang membuat §A11.2 ("jangan mengubah
   perilaku alur yang sudah ada") bisa dibuktikan, bukan cuma dijanjikan.

---

## Fase 1 — Lapisan data, fixture, metric catalog

### Berkas baru

| Berkas | Isi |
| --- | --- |
| `src/lib/asisten/config.ts` | `DATA_MODE`, pemetaan domain→departemen (§A5), batas (periode maks 12 bulan, `limit` maks 50, rate limit), daftar domain yang `unavailable` beserta alasannya |
| `src/lib/asisten/katalog-metrik.ts` | Metric catalog `demo-1`: nama, rumus, satuan, rujukan berkas:baris, `denominator_label` |
| `src/lib/asisten/amplop.ts` | Tipe `ToolResult<T>` persis §A6, plus pembantu `ok()`, `kosong()`, `terlarang()`, `takTersedia()` |
| `src/lib/asisten/periode.ts` | Pembungkus tipis atas `PRESET_PERIODE`/`bacaPeriode` yang sudah ada → `{from, to, label}` + batas 12 bulan |
| `src/lib/asisten/sumber/proto.ts` | Adapter ke repository Proto. Tanpa logika agregasi baru |
| `src/lib/asisten/sumber/jarwo-gaya/*.ts` | Fixture deterministik: `delivery.ts`, `quality.ts`, `production.ts`, `open-items.ts`, `index.ts` |
| `tests/unit/asisten-data.test.ts` | Angka fixture tetap; adapter Proto cocok dengan fungsi repository yang sama |

### Keputusan yang saya ambil di fase ini

- **`DATA_MODE` terpisah dari `DEMO_MODE`.** Alasan di AUDIT §8.5. `DATA_MODE`
  bawaan `demo`; pada `production` seluruh domain fixture menjawab
  `unavailable`/`no_source`.
- **Fixture deterministik tanpa `Math.random()`.** Angka dasar dari §A4 dan
  Lampiran A. Panel 1, 2, 4, 5 dan label pareto jenis NG **tidak** diisi sebagai
  fakta; bila perlu, diberi `synthetic: true` sesuai perintah §A4.
- **Nama orang di fixture** diambil dari akun demo Proto, tidak memakai nama di
  Bagian B (mis. "Aldi Kurnadi", "Dwi Purwanti") karena itu orang nyata di sistem
  Jarwo. §A4 melarangnya.
- **Angka Bagian B tidak dipakai sebagai ekspektasi tes untuk data Proto** —
  lihat AUDIT §8.1. Tes membandingkan adapter dengan fungsi repository, bukan
  dengan konstanta.

**Selesai bila:** `npm test` lulus termasuk `asisten-data.test.ts`; adapter Proto
menghasilkan angka identik dengan `statDashboard`/`analisis`/`kpi` pada filter sama.

---

## Fase 2 — Tool, otorisasi, audit

### Berkas baru

| Berkas | Isi |
| --- | --- |
| `src/lib/asisten/tools/index.ts` | Registri tool bergaya `REGISTRI` yang sudah ada: nama → `{skema zod, izin, jalan}` |
| `src/lib/asisten/tools/*.ts` | 17 tool §A6, satu berkas per domain |
| `src/lib/asisten/izin.ts` | Peta tool → aksi `permissions.ts` yang sudah ada |
| `src/lib/asisten/batas.ts` | Rate limit per pengguna + timeout |
| `tests/unit/asisten-tools.test.ts` | Matriks 5 role × domain, parameter di luar enum, periode melebihi batas |

### Pemetaan tool → izin yang sudah ada

Tidak ada aksi izin baru kecuali satu: `asisten.view`.

| Tool | Izin yang dipakai |
| --- | --- |
| `get_problem_summary`, `list_problem_records`, `get_problem_detail` | `saring(user,…)` / `report.view` — lingkup baris otomatis |
| `get_repeat_problems`, `get_department_performance` | `analysis.view` → **KARYAWAN ditolak** (AUDIT §8.3) |
| `get_monthly_report`, `get_top_performers` | `sumberMpr(user,…)` + `analysis.view` |
| `get_jarwo_inbox_summary` | `daftarJarwo(u,…)` |
| `get_po_summary` | `po.view` (flag `canManagePo`, bukan departemen) |
| `get_delivery_summary`, `get_quality_summary`, `get_production_summary`, `get_open_items_summary` | pemetaan domain→departemen dari `config.ts`; `PIMPINAN`/`ADMIN` semua |
| `get_sales_summary` | selalu `unavailable` / `no_source` |
| `get_oee_summary`, `get_2hk_summary` | selalu `unavailable` / `definition_not_verified` |

### Audit

Pakai `catatAudit()` yang sudah ada ([`repositories/audit.ts`](../../src/lib/data/repositories/audit.ts)).
**Satu masalah yang harus diselesaikan dulu:** `catatAudit` menulis ke koleksi
`audit` lewat `db()`, jadi memanggilnya berarti **menulis** — sementara §A11.1
mewajibkan read-only. Dua pilihan, saya minta keputusanmu:

- **(a) Audit asisten tidak masuk koleksi `audit`**, cukup `console.info`
  terstruktur yang terbaca di log Vercel. Benar-benar read-only, tapi tidak
  terlihat di halaman `/admin/audit`.
- **(b) Audit asisten masuk koleksi `audit`** seperti aksi lain. Lebih berguna
  untuk pemilik, tapi asisten jadi menulis satu baris per pertanyaan — melunakkan
  §A11.1 dan menambah beban tulis ke Upstash.

**Usul saya: (a) untuk MVP.** §A11.1 adalah aturan keras dan tulisan audit per
pertanyaan akan menggandakan jumlah penulisan ke Upstash tanpa manfaat langsung
untuk demo.

**Selesai bila:** tes otorisasi 5 role dan tes keamanan §A9.3 lulus.

---

## Fase 3 — Orkestrator dan renderer

### Berkas baru

| Berkas | Isi |
| --- | --- |
| `src/app/api/asisten/route.ts` | Endpoint POST. Sesi → intent → tool → renderer → validator |
| `src/lib/asisten/intent.ts` | Intent resolver: teks → `{tool, parameter, periode}` berskema zod |
| `src/lib/asisten/renderer/templat.ts` | `TemplateRenderer` deterministik, tanpa model |
| `src/lib/asisten/renderer/llm.ts` | `LLMRenderer`, kunci hanya dari env server |
| `src/lib/asisten/validator-angka.ts` | Setiap angka di teks akhir harus ada di hasil tool |
| `src/lib/asisten/riwayat.ts` | Riwayat per pengguna, maks 50, retensi 30 hari |
| `tests/unit/asisten-orkestrasi.test.ts` | 12 golden question §A9.1, validator angka, prompt injection |

### Hal yang perlu kamu putuskan di fase ini

**Riwayat chat disimpan di mana?** §A2.9 minta per pengguna, maks 50, retensi 30
hari, bisa dihapus pengguna. Menyimpannya berarti **menulis** — sama seperti
masalah audit di atas. Pilihan:

- **(a) Koleksi baru `asistenRiwayat` di store.** Sinkron antar perangkat, tahan
  refresh, tapi menambah koleksi dan membuat asisten menulis.
- **(b) Hanya di memori tab (tidak persisten).** Benar-benar read-only, tapi
  riwayat hilang setiap refresh — dan §A2.9 jelas minta persisten.

**Usul saya: (a)**, dengan pengecualian tertulis terhadap §A11.1 khusus untuk
riwayat milik pengguna sendiri. Alasannya: §A2.9 secara eksplisit meminta
penyimpanan dan penghapusan oleh pengguna, jadi di sini spesifikasi memang
menghendaki tulisan. Yang tetap dilarang: menulis data domain (DPR, MPR, PO).

> Catatan dari pengalaman pekerjaan sebelumnya: **jangan** menyimpan riwayat di
> `localStorage`. Itu pernah dipakai sebagai tambalan untuk status baca
> notifikasi dan menyembunyikan bug nyata selama berhari-hari
> ([`storage-audit.md`](../storage-audit.md) §5).

**Penyedia LLM.** `LLM_PROVIDER`/`LLM_API_KEY` belum ada. Tanpa kunci,
`TemplateRenderer` yang jalan — dan §A10 Fase 3 memang menuntut semua golden
question lulus pada mode templat. Jadi Fase 3 bisa selesai penuh **tanpa** kunci
API. Bila nanti mau mode LLM, modelnya hanya menerima hasil terstruktur dan
teksnya tetap diperiksa validator angka.

**[BERHENTI]** demo ke pemilik sebelum UI.

---

## Fase 4 — UI

### Berkas baru

`src/app/(app)/asisten/page.tsx`, `src/components/asisten/{PanelAsisten,
Percakapan,KartuJawaban,DataDiLayar,RiwayatTanya,ChipPeriode,Saran}.tsx`.

### Dua titik sambung ke kode yang sudah ada

Hanya dua, dan keduanya aditif:

1. `src/components/layout/menu.ts` — satu baris
   `if (can(u, 'asisten.view')) m.push({…})`.
2. `src/lib/auth/routes.ts` — satu aturan `{ prefix: '/asisten', … }`.

Plus satu aksi baru `asisten.view` di `permissions.ts` dan satu kasus di tes
matriks izin. Tidak ada perilaku alur lama yang berubah.

### Pemakaian ulang komponen (AUDIT §7)

`PageHeader`, `Card`, `EmptyState`, `KartuGalat`, `SkeletonDaftar`, `KpiCard`,
`BarH` (pareto), `Donat`, `Garis`, `Badge`, `Dialog`, `Button`, `Field`,
`Combobox`, `Pagination`, `Toast`. Pola panel sisi + drawer mobile mengikuti
`PanelNotifikasi` di dalam `Shell.tsx`. Chip periode memakai `PRESET_PERIODE`
yang sudah ada — **tidak** membuat sistem periode kedua.

**Satu batasan keras:** tombol asisten di navbar harus **ikon saja**, tanpa teks
terlihat; nama aksesibelnya di atribut. Teks di navbar akan menggagalkan tes
kontrak antarmuka (AUDIT §7).

**Selesai bila:** semua akun demo bisa memakai asisten sesuai haknya, di mobile
dan desktop, dengan seluruh state §A8 tampil.

---

## Fase 5 — QA dan serah terima

- Jalankan `npm run typecheck`, `npm test`, `KV_TEST=1 npm test`, `npm run build`.
  **`npm run lint` akan dilaporkan sebagai tidak berfungsi** (AUDIT §8.7), bukan
  sebagai lulus.
- Uji manual per role dengan akun demo.
- Perbarui `docs/`: cara menjalankan, konfigurasi, daftar tool, batasan yang
  diketahui.

---

## Risiko

| # | Risiko | Mitigasi |
| --- | --- | --- |
| R1 | **Kebocoran data lintas lingkup.** Risiko terbesar fitur ini. | Tool wajib lewat repository ber-`user`; dilarang memanggil `db()`. Tes matriks 5 role × domain, memeriksa kebocoran di hasil tool, di teks jawaban, **dan** di riwayat. |
| R2 | **Prompt injection** lewat deskripsi DPR dan nama berkas. | Teks dari data dibungkus blok bertanda dan diperlakukan sebagai data; instruksi di dalamnya diabaikan. Ada tes khusus §A9.3. |
| R3 | **Angka karangan dari model.** | Validator angka: setiap angka di teks akhir harus ada di hasil tool, kalau tidak teks model dibuang dan `TemplateRenderer` dipakai. Mode bawaan tanpa kunci API = templat. |
| R4 | **Angka asisten berbeda dari layar.** | Pakai fungsi agregasi yang sama dengan halaman. Tidak menulis agregasi kedua. |
| R5 | **Fixture gaya Jarwo disalahartikan sebagai data nyata.** | Folder terpisah, `source: "demo.jarwo_style.*"`, `synthetic` di amplop, lencana "Simulasi gaya Jarwo" di setiap jawaban, dan `unavailable` saat `DATA_MODE=production`. |
| R6 | **Asisten menulis padahal harus read-only.** | Tidak ada tool tulis di registri; ada tes yang menegaskan registri tidak memuat satu pun. Dua pengecualian (audit, riwayat) menunggu keputusanmu di Fase 2 dan 3. |
| R7 | **Beban Upstash naik.** Paket Free, satu database untuk semua environment. | Tool hanya membaca snapshot RAM yang sudah dimuat per permintaan — nol perintah Redis tambahan. Rate limit per pengguna. |
| R8 | **Nama "Beesha" tertukar** dengan `BeeshaSettings` yang sudah ada (AUDIT §8.2). | Namakan modul baru `asisten`/`Asisten`. Jangan menyentuh `BeeshaSettings`. |
| R9 | **Ambiguitas definisi** ("terbaik", "rusak", "penjualan"). | Aturan §A2 dikodekan di `config.ts`, bukan disebar di prompt. "Terbaik" menawarkan chip kriteria; "rusak" = NG dengan definisi tertulis; "penjualan" selalu `unavailable`. |
| R10 | **Data tidak lagi kembali ke seed** sejak 3 Des (AUDIT §8.1), jadi tes yang memakai angka tetap akan rapuh. | Golden question membandingkan dengan hasil kueri langsung, bukan konstanta. |

---

## Hal yang berbeda dari spesifikasi dan usul saya

Ringkasan; rinciannya di AUDIT §8.

| # | Beda | Usul |
| --- | --- | --- |
| 1 | Berkas spesifikasi tidak ada di repo | Kamu simpan berkas aslinya ke `docs/`. Saya tidak mengetik ulang dokumen normatif. |
| 2 | Angka Bagian B (447 DPR, 23 Jarwo) tidak cocok dengan data sekarang (468, 34) | Pakai sebagai latar, bukan ekspektasi tes. |
| 3 | Lingkup role di kode lebih luas dari tabel §A5 | **Ikuti kode**, catat di metric catalog. Menyempitkan khusus asisten akan membuat jawabannya beda dari halaman DPR. |
| 4 | `po.view` memakai flag `canManagePo`, bukan departemen Purchasing | Ikuti kode. |
| 5 | `analysis.view` menolak KARYAWAN — tidak disebut §A5 | Hormati; Karyawan tidak dapat `get_repeat_problems`/`get_department_performance`. |
| 6 | Pemetaan "domain gaya Jarwo → departemen" belum ada, dan §A5 hanya menyebut 3 dari 11 departemen | Petakan eksplisit di `config.ts`; departemen tanpa pemetaan → `forbidden`, jangan diam-diam kosong. |
| 7 | Tidak ada SQL, jadi larangan "SQL bebas" perlu diterjemahkan | Larangan memanggil `db()` langsung dari tool. |
| 8 | `npm run lint` tidak berfungsi | Laporkan apa adanya; jangan diklaim lulus. Perbaikan ESLint di luar lingkup fitur ini. |
| 9 | Audit dan riwayat chat keduanya berarti menulis, bertabrakan dengan §A11.1 | Dua pertanyaan terbuka di Fase 2 dan Fase 3 di atas. Usul: audit ke log saja; riwayat ke store. |

---

## Yang saya minta sebelum mulai Fase 1

1. **Persetujuan rencana ini.**
2. **Simpan berkas spesifikasi** ke `docs/SPEC_ASISTEN_ANALITIK_PHM_FINAL.md`.
3. **Keputusan audit** (Fase 2): log saja, atau masuk koleksi `audit`?
4. **Keputusan riwayat chat** (Fase 3): koleksi baru di store, atau tidak persisten?

Butir 3 dan 4 tidak memblokir Fase 1 — kalau kamu mau, saya mulai Fase 1 sambil
kamu memikirkannya.
