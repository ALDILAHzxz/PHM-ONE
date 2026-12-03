# AUDIT — Asisten Analitik PHM One Proto

Fase 0 dari `SPEC_ASISTEN_ANALITIK_PHM_FINAL.md` §A10. **Tidak ada kode aplikasi
yang diubah.** Tanggal: 3 Desember 2026. Branch: `feat/asisten-analitik`.

> **Temuan nomor nol: berkas spesifikasinya tidak ada di repo.**
> `docs/SPEC_ASISTEN_ANALITIK_PHM_FINAL.md` tidak ada — isinya dikirim lewat chat.
> Saya **tidak** menyalin ulang isinya ke repo dengan tangan: itu dokumen normatif,
> dan salinan hasil pengetikan ulang berisiko berbeda halus dari aslinya, yang
> justru berbahaya untuk dokumen yang menjadi sumber kebenaran. Simpan berkas
> aslinya sendiri ke `docs/SPEC_ASISTEN_ANALITIK_PHM_FINAL.md`. Semua rujukan
> §A… dan §B… di dokumen ini menunjuk ke berkas itu.

---

## 1. Stack dan router

| Hal | Kenyataan |
| --- | --- |
| Framework | Next.js **15.1.7**, App Router, React 19 |
| Bahasa | TypeScript 5.7, `strict: true`, alias `@/*` → `src/*` |
| Styling | Tailwind 3.4 + token CSS kustom di `src/app/globals.css` |
| Ikon | `lucide-react` |
| Validasi | **Zod 4** (dipakai klien *dan* server) |
| Uji | Vitest 5 (unit), Playwright (e2e) |
| Penyimpanan | Upstash Redis via `DataStore` (lihat §4) |
| Runtime | Node; di-deploy ke Vercel (`phmoneproto`) |

**Tidak ada database SQL dan tidak ada ORM.** Aturan §A6 "tanpa SQL bebas" jadi
otomatis terpenuhi — tidak ada jalur SQL yang bisa dipakai model. Risiko yang
sepadan di arsitektur ini adalah akses langsung ke snapshot `db()`, yang harus
dicegah dengan cara lain (lihat §9.2).

**Route group:**

- `src/app/(app)/…` — aplikasi sebenarnya, 20 halaman, semua `requireUser()`.
- `src/app/(legacy)/…` — modul manufaktur lama di belakang
  `NEXT_PUBLIC_FEATURE_MANUFAKTUR=false`. **Jangan disentuh.**
- `src/app/api/…` — 11 route handler.

Rute `(app)` yang ada: `/dashboard`, `/mpr`, `/reports`, `/reports/[id]`,
`/reports/[id]/edit`, `/reports/new`, `/my-problem`, `/validasi`, `/analysis`,
`/jarwo`, `/purchasing/po`, `/purchasing/po/[id]`, `/purchasing/po/new`,
`/notifikasi`, `/bantuan`, `/tidak-berwenang`, `/admin/{master,pengguna,audit,pengaturan}`.

## 2. Autentikasi dan sesi

- **Cookie bertanda tangan HMAC-SHA256**, nama `phm_sesi`
  ([`src/lib/auth/token.ts`](../../src/lib/auth/token.ts)). Klaim: `uid`, `role`,
  `canManagePo`, `mcp`, `ver`, `ingat`, `exp`, `seen`. Tidak ada sesi di store.
- `getUser()` ([`session.ts`](../../src/lib/auth/session.ts)) memverifikasi ulang
  klaim terhadap data terbaru: pengguna harus ada, tidak `INACTIVE`, dan
  `credentials.sessionVersion` harus cocok. Dibungkus `cache()` React, jadi satu
  kali per permintaan.
- `requireUser(aksi?, sumber?)` dipakai setiap halaman: sesi → penjaga rute →
  izin tambahan.
- Tiga lapis penjagaan: `middleware.ts` (prefix rute) → halaman
  (`requireUser`) → aksi tulis (`assertCan`).

**Untuk asisten:** `getUser()` adalah satu-satunya sumber identitas yang sah.
Role dan departemen **tidak boleh** diambil dari isi percakapan atau parameter
tool — §A5 terpenuhi secara alami bila tool memanggil `getUser()` sendiri.

## 3. Role dan otorisasi

Lima role: `KARYAWAN`, `LEADER`, `KADEPT`, `PIMPINAN`, `ADMIN`
([`src/lib/types.ts`](../../src/lib/types.ts)).

**[`src/lib/auth/permissions.ts`](../../src/lib/auth/permissions.ts) adalah satu-satunya
tempat keputusan boleh/tidak.** 22 aksi ber-enum, fungsi murni, dengan dua
fungsi kunci:

```ts
isLintasDepartemen(u)        // PIMPINAN atau ADMIN → lihat semua
dalamLingkup(u, report)      // otorisasi tingkat BARIS
```

`dalamLingkup()`:

| Role | Lingkup nyata di kode |
| --- | --- |
| KARYAWAN | laporan yang dia buat, dilaporkan atas namanya, **atau** dia PIC-nya |
| LEADER / KADEPT | laporan departemennya **atau** yang departemennya jadi PIC |
| PIMPINAN / ADMIN | semua |

**Temuan paling berguna untuk fitur ini:** `saring()` di
[`repositories/reports.ts:55`](../../src/lib/data/repositories/reports.ts#L55)
menerapkan otorisasi **di dalam kuerinya**:

```ts
const dept = isLintasDepartemen(user) ? f.dept : '';   // filter dept diabaikan untuk role sempit
...
if (!dalamLingkup(user, r)) return false;              // saring per baris
```

Jadi tool asisten yang memakai `saring(user, …)` mendapat otorisasi baris
**gratis dan konsisten** dengan layar yang sudah ada. Pola yang sama ada di
`daftarJarwo(u, …)`, `daftarPo(u, …)`, `sumberMpr(user, …)`, dan `statDashboard(user, …)`.

Penjaga rute ada di [`auth/routes.ts`](../../src/lib/auth/routes.ts) (`ATURAN_RUTE`),
dan menu digerakkan `can()` di [`components/layout/menu.ts`](../../src/components/layout/menu.ts).
Menambah "Asisten Analitik" = satu baris di `menu.ts` + satu aturan rute + satu
aksi izin baru.

## 4. Skema dan lapisan data

Tidak ada migrasi. Bentuk data didefinisikan di
[`src/lib/types.ts`](../../src/lib/types.ts) dan diserialisasi sebagai JSON per
entitas.

**Lapisan:**

```
Redis (Upstash)  →  DataStore (driver.ts)  →  Instans (snapshot RAM per proses)
                 →  db(): Db               →  repositories/*  →  halaman
                                           →  services/*      →  /api/aksi/[nama]
```

- `DataStore` ([`store/driver.ts`](../../src/lib/data/store/driver.ts)): 11 method,
  semua `async`. Dua driver: `StoreMemory` (lokal/uji) dan `StoreKv` (Upstash).
- `Instans` ([`store/index.ts`](../../src/lib/data/store/index.ts)) memegang
  snapshot seluruh basis data di RAM dan menulis **selisih per entitas**.
- `db()` sinkron, wajib didahului `pastikanDb()` pada permintaan yang sama.
- Koleksi: `departments, sections, locations, machines, categories, users,
  credentials, attempts, reports, history, media, reactions, subscriptions,
  jarwo, pos, audit, notifPrefs, meta, notifications` (+ `thumbs` terpisah).

**Volume data nyata di production (3 Des 2026):**

| Koleksi | Jumlah |
| --- | --- |
| reports | 468 |
| history | 1.322 |
| reactions | 327 |
| users | 37 |
| jarwo | 34 |
| pos | 8 |
| departments / categories / locations | 11 / 11 / 11 |
| sections / machines | 16 / 24 |

Implikasi untuk asisten: **seluruh data sudah ada di RAM** saat permintaan
berjalan. Tool tidak perlu kueri; cukup fungsi murni atas array. Agregasi 468
laporan itu murah. Tidak ada alasan menambah cache, dan cache justru berisiko
melewati `dalamLingkup`.

## 5. Sumber data per modul

Semua sudah ada dan bisa dipakai ulang. **Tidak ada endpoint yang perlu ditebak.**

| Modul | Berkas | Fungsi yang relevan |
| --- | --- | --- |
| Dashboard | [`repositories/dashboard.ts`](../../src/lib/data/repositories/dashboard.ts) | `statDashboard(user, f)` → status, prioritas, overdue, per-dept, per-kategori, tren 30 hari; `jumlahTugasPic(user)` |
| DPR daftar/detail | [`repositories/reports.ts`](../../src/lib/data/repositories/reports.ts) | `saring`, `urutkan`, `halamankan`, `daftarLaporan`, `cariLaporan`, `keBaris`, `riwayat`, `mediaLaporan`, `waktuTutup` |
| Analysis | [`src/lib/analysis.ts`](../../src/lib/analysis.ts) | `analisis(arr, dari, sampai)` → tren, kategori, corrective/preventive, **`Berulang`** per equipment, performa dept |
| MPR | [`repositories/mpr.ts`](../../src/lib/data/repositories/mpr.ts) + [`src/lib/mpr/index.ts`](../../src/lib/mpr/index.ts) | `sumberMpr(user, f)`, `kpi`, `kpiDuaBulan`, `terbaikUser`, `terbaikDept`, `palingResponsif`, `peringkatDept`, `penyelesai`, `perKunci`, `MIN_PROBLEM = 3`, `tervalidasi()` |
| Laporan Jarwo | [`repositories/jarwo.ts`](../../src/lib/data/repositories/jarwo.ts) | `daftarJarwo(u, f, …)`, `sebaranJarwo(f)`, `jarwoTerbuka(dept)`, `belumDitangani` |
| Purchase Order | [`repositories/po.ts`](../../src/lib/data/repositories/po.ts) | `daftarPo(u, f, …)`, `cariPo(u, id)`, `poTerkait(reportId)` |
| Master data | [`repositories/master.ts`](../../src/lib/data/repositories/master.ts) | `opsiDepartemen`, `opsiKategori`, `opsiMesin`, `namaDepartemen`, `anggotaDepartemen` |
| Audit | [`repositories/audit.ts`](../../src/lib/data/repositories/audit.ts) | `catatAudit(…)` — **sudah ada**, bisa dipakai untuk audit asisten (§A7.8) |

**Periode sudah distandarkan.** [`src/lib/report/query.ts`](../../src/lib/report/query.ts)
punya `PRESET_PERIODE` dengan nilai `hari-ini`, `7-hari`, `bulan-ini`,
`bulan-lalu` — **sama persis** dengan chip yang diminta §A8, dan `bacaPeriode()`
mengubahnya menjadi `{dari, sampai, label}`. Jangan membuat sistem periode kedua.

**Definisi metrik yang sudah terkunci di kode** (jadi metric catalog `demo-1`
harus mengutip ini, bukan mengarang):

- `tervalidasi(r)` = `status === 'COMPLETED'` **dan** ada `verifiedById` **dan**
  ada `verifiedAt` **dan** validatornya bukan orang yang terlibat langsung
  (`!terlibatLangsung(verifiedById, r)`). Jadi "selesai tervalidasi" lebih ketat
  daripada sekadar COMPLETED — ini yang dipakai seluruh MPR.
- `tertutupSendiri(arr)` = COMPLETED tanpa validator lain. Di prototipe selalu 0.
- `MIN_PROBLEM = 3` untuk kelayakan leaderboard, tie-break median penyelesaian.
- `isOverdue(r, today)` = `dueDate !== null && dueDate < today && status bukan
  COMPLETED/CANCELLED` ([`report/status.ts:21`](../../src/lib/report/status.ts#L21)).
  **Dimensi terpisah**, tidak ikut dijumlahkan ke status (sesuai §A6).
- `agingHari(r, today)` dihitung sampai `verifiedAt` bila COMPLETED, selain itu
  sampai hari ini.
- `waktuTutup`, `alasanEskalasi`, `terlibatLangsung` di modul yang sama.

## 6. Konfigurasi lingkungan

Env yang **benar-benar dibaca kode**:

```
SESSION_SECRET  DEMO_MODE  SEED_PASSWORD  SEED_TODAY
STORAGE_DRIVER  PHM_STORE  KV_PREFIX  KV_REST_API_URL  KV_REST_API_TOKEN
NEXT_PUBLIC_FEATURE_MANUFAKTUR  VERCEL_ENV  NODE_ENV
```

Yang **belum ada** dan dibutuhkan spesifikasi:

| Diminta | Keadaan |
| --- | --- |
| `DATA_MODE=demo\|production` (§A4) | **Belum ada.** Yang ada `DEMO_MODE=true\|false`, dipakai untuk banner demo, sandi demo, dan bypass wajib-ganti-sandi — **bukan** untuk memilih sumber data. Keduanya berbeda guna dan tidak boleh disatukan. |
| `LLM_PROVIDER`, `LLM_API_KEY` (§A7.5) | **Belum ada.** |

Di Vercel saat ini terpasang: `KV_REST_API_URL`, `KV_REST_API_TOKEN`,
`SESSION_SECRET`, `DEMO_MODE`, `SEED_PASSWORD` (Production + Preview).

## 7. Design system

[`src/app/globals.css`](../../src/app/globals.css) memuat token lengkap:
`--brand*`, `--primary*`, `--card`, `--muted*`, `--border*`, `--accent`,
`--ring`, `--sidebar*`, `--overlay`, `--shadow-{card,modal,pop}`, `--demo*`,
`--status-{open,completed,cancelled,…}{,-soft,-strong}`, `--chart-*`,
`--h-header`, `--h-bottomnav`. Mode terang dan gelap, plus ukuran teks
normal/besar. Konvensi proyek: **jangan memakai nilai mentah di komponen**.

Primitif yang bisa dipakai ulang untuk UI asisten (§A8):

| Butuh | Sudah ada |
| --- | --- |
| Kartu, judul halaman | `Layout.tsx`: `PageHeader`, `Card`, `Info`, `Catatan` |
| State kosong/galat/loading | `Layout.tsx`: `EmptyState`, `KartuGalat`, `SkeletonDaftar`, `SkeletonHalaman` |
| Kartu KPI | `KpiCard.tsx` |
| Grafik kecil | `Charts.tsx`: `BarH` (batang horizontal — cocok untuk pareto), `Donat`, `Garis` |
| Lencana status | `Badge.tsx` |
| Dialog / lembar | `Dialog.tsx` |
| Tombol, field, combobox, paginasi | `Button.tsx`, `Field.tsx`, `Combobox.tsx`, `Pagination.tsx` |
| Toast | `Toast.tsx` |

Pola panel sisi + drawer mobile sudah dipakai `PanelNotifikasi` di dalam
`Shell.tsx` (state `drawer`, `aside` untuk desktop). **Pola ini yang harus
ditiru** untuk panel asisten, bukan tampilan baru.

Satu batasan keras yang mudah dilanggar: `InterfaceContractTest` versi Next —
kontrol aksi di navbar **tidak boleh punya teks terlihat**. Tombol asisten di
navbar harus ikon saja, nama aksesibelnya di atribut.

## 8. Yang berbeda dari spesifikasi

Dicatat sesuai perintah "sebutkan dengan jujur hal-hal di codebase yang berbeda".

### 8.1 Angka di Bagian B tidak cocok dengan data sekarang

| Bagian B | Sekarang | Sebab |
| --- | --- | --- |
| 447 DPR | **468** | Seed bergantung tanggal (`SEED_TODAY`), dan data kini menetap di Upstash sejak 3 Des sehingga bertambah |
| Inbox Jarwo 23 | **34** | idem |
| PO 8 | 8 | cocok |
| Analysis total 60 | bergantung filter | benar, itu total pada filter Analysis |

**Konsekuensi penting:** sejak penyimpanan permanen aktif (3 Des 2026), data
Proto **tidak lagi kembali ke seed** setiap cold start. Angka di Bagian B adalah
snapshot mati, **bukan** nilai yang boleh dijadikan ekspektasi tes. Tes golden
question (§A9.1) harus membandingkan jawaban asisten dengan hasil kueri langsung
pada filter yang sama — jangan menuliskan angka tetap di dalam tes.

### 8.2 Nama "Beesha" sudah terpakai untuk hal lain

`BeeshaSettings` di [`types.ts:140`](../../src/lib/types.ts#L140) **bukan** asisten
analitik: isinya `webhookUrl`, `groupTarget`, `baseUrl`, `kritisH2Jarwo` —
pengaturan notifikasi keluar, dikelola di `/admin/pengaturan`. Fitur baru ini
harus memakai nama lain (mis. `Asisten`, `asisten.*`) agar tidak tertukar.

Ada juga `src/legacy/components/assistant/BeeshaAssistant.tsx` dan
`BeeshaFab.tsx`, tetapi keduanya **hanya** dipakai `src/legacy/.../AppLayout.tsx`
di route group `(legacy)` yang mati di belakang feature flag. Kode itu memakai
`localStorage` dan context klien — **tidak boleh** dijadikan dasar. Mulai bersih.

### 8.3 Lingkup role di kode lebih luas dari tabel §A5

| §A5 | Kenyataan `dalamLingkup()` |
| --- | --- |
| Karyawan: "record milik sendiri" | juga laporan yang **dia PIC-nya** |
| Leader/Kadept: "departemen sendiri" | juga laporan yang **departemennya jadi PIC** |

Ini bukan cacat — justru konsisten dengan layar yang sudah ada, dan §A9.1
mewajibkan angka asisten identik dengan layar sumber. **Rekomendasi: ikuti
kode**, dan catat definisi lingkup ini di metric catalog. Menyempitkan lingkup
khusus untuk asisten akan membuat jawabannya berbeda dari halaman DPR, yang
justru melanggar semangat §A9.

Tambahan yang tidak ada di §A5 tapi ada di kode dan harus dihormati:

- `analysis.view` **menolak KARYAWAN**. Jadi `get_repeat_problems` dan
  `get_department_performance` tidak boleh dijawab untuk Karyawan.
- `po.view` bergantung pada flag per-pengguna `canManagePo`, **bukan** departemen
  Purchasing. §A5 menulis "Hanya jika Purchasing"; di kode itu flag yang
  diberikan Admin. Ikuti kode.
- `validation.view` khusus KADEPT dan PIMPINAN.

### 8.3.1 Dua repository yang **tidak** menyaring per baris

Ditemukan saat mengerjakan Fase 1; penting untuk desain otorisasi Fase 2, karena
tidak semua repository berperilaku seperti `saring()`.

| Fungsi | Perilaku sebenarnya |
| --- | --- |
| `sumberMpr(user, f)` | Menyaring **per departemen** lewat `cocokMpr`, **bukan** `dalamLingkup`. Untuk role sempit, `deptMpr` mengunci ke departemen pengguna, lalu seluruh laporan departemen itu masuk agregat. Jadi KARYAWAN melihat agregat MPR **departemennya**, bukan hanya laporannya sendiri. |
| `daftarPo(u, f, …)` | **Tidak menyaring baris sama sekali.** Semua PO dikembalikan; `u` hanya dipakai menutup detail DPR tertaut yang di luar lingkup. Pintunya adalah izin `po.view` di tingkat halaman. |

Keduanya **konsisten dengan layar yang sudah ada**: `/mpr` ada di menu dasar
untuk semua role tanpa penjaga rute, dan `/purchasing` dijaga `po.view`. Jadi
asisten harus meniru itu, bukan memperketatnya — kalau diperketat, angka MPR di
asisten akan berbeda dari halaman MPR untuk pengguna yang sama.

Implikasi untuk Fase 2: pintu `get_monthly_report` dan `get_top_performers`
adalah `analysis.view` (yang menolak KARYAWAN), **bukan** penyaringan baris; dan
pintu `get_po_summary` adalah `po.view`. Ini ditulis di sini supaya tidak
disalahpahami sebagai kebocoran saat tes otorisasi dibaca orang lain.

### 8.4 "Domain departemennya saja (Produksi/PPIC/QC)" belum punya padanan

§A5 membatasi data gaya Jarwo per departemen Leader/Kadept. Di codebase tidak ada
pemetaan "domain → departemen". Ini **konsep baru** yang harus dibuat di konfigurasi
asisten, bukan ditemukan. Sebelas departemen yang ada (id = slug dari namanya):
`akunting-finance`, `produksi`, `ppic`, `qc-proses`, `engineering`, `maintenance`,
`q-gate`, `purchasing`, `hrd`, `management`, `general-affair`.

Catatan: §A5 menyebut "Produksi/PPIC/QC" saja. Delapan departemen lain — termasuk
Engineering dan Maintenance yang justru paling sering jadi PIC — tidak kebagian
domain apa pun. Usul saya di `PLAN.md`: domain gaya Jarwo dipetakan eksplisit di
konfigurasi, departemen tanpa pemetaan mendapat `forbidden`, bukan diam-diam kosong.

### 8.5 `DATA_MODE` berbeda guna dari `DEMO_MODE`

Lihat §6. Keduanya harus tetap terpisah: `DEMO_MODE` mengatur banner dan sandi
demo; `DATA_MODE` mengatur apakah domain fixture gaya Jarwo menjawab atau
`unavailable`. Menyatukannya akan mematikan banner demo atau membocorkan fixture.

### 8.6 Tidak ada SQL, jadi risikonya bergeser

§A6 dan §A11 melarang "SQL bebas". Tidak ada SQL sama sekali. Risiko yang
sepadan: `db()` memberi akses **seluruh** snapshot tanpa filter. Jadi aturan
kerasnya harus diterjemahkan: **tool asisten tidak boleh memanggil `db()`
langsung**, selalu lewat repository yang menerima `user`.

### 8.7 `npm run lint` tidak berfungsi — **sudah diperbaiki**

Saat audit ditulis: ESLint belum pernah dikonfigurasi dan `next lint` sudah
deprecated, sehingga perintahnya berhenti meminta input interaktif.

**Sudah dibereskan.** ESLint 9 dengan flat config (`eslint.config.mjs`), memakai
`eslint-config-next` lewat `FlatCompat`, dan skripnya menjadi `eslint .`. ESLint
dipatok `^9` karena `eslint-config-next@15.1.7` hanya mendukung
`^7 || ^8 || ^9`; ESLint 10 akan bentrok peer-dependency.

Hasil lint pertama hanya menemukan **tiga** temuan, dan ketiganya pada kode yang
ditambahkan pekerjaan ini sendiri — codebase lamanya bersih. Semuanya sudah
diperbaiki dan `npm run lint` sekarang keluar dengan kode 0.

`src/legacy/`, `src/app/(legacy)/`, dan `legacy-laravel/` dikecualikan: dua yang
pertama ada di belakang feature flag yang mati, yang ketiga arsip PHP yang tidak
boleh disentuh.

### 8.8 Tes gagal dari path berhuruf drive kecil — **sudah diperbaiki**

Saat audit ditulis: `npm test` hanya jalan dari path berhuruf drive besar. Dari
`c:` huruf kecil, `vitest` memuat dirinya dua kali dan 11 berkas uji gagal
sebelum satu tes pun jalan, dengan pesan yang menyesatkan ("Vitest failed to
find the runner"). Rinciannya di [`storage-audit.md`](../storage-audit.md) §10.1.

**Sudah dibereskan.** `npm test` kini melewati `scripts/test.mjs`, yang
menormalkan huruf drive menjadi besar lalu menjalankan vitest dengan direktori
kerja itu. Terverifikasi lulus dari huruf kecil maupun besar, dengan argumen
tambahan, dan dengan `KV_TEST=1`. Di Linux dan macOS tidak berefek karena tidak
ada huruf drive — termasuk di CI.

Mengatur `root` di `vitest.config.mts` saja **tidak cukup** dan sudah dicoba:
resolusi paket `vitest` mengikuti direktori kerja proses, bukan `root` Vite.

### 8.9 Kerentanan dependensi — **sudah diperbaiki**

`npm audit` sebelumnya melaporkan 4 kerentanan (3 sedang, 1 tinggi):

- **postcss 8.4.31** (tinggi) di dalam `node_modules/next/`. Diselesaikan dengan
  `overrides: { "postcss": "$postcss" }` plus menaikkan dependensi langsungnya,
  sehingga salinan bersarang memakai versi yang sama dengan akar.
- **uuid 8.3.2** (sedang) lewat `exceljs`, advisory GHSA-w5hq-g745-h8pq.
  Diselesaikan dengan `overrides: { "uuid": "^11.1.1" }`.

Catatan kejujuran soal uuid: `exceljs` hanya memakai `uuid.v4()`, sedangkan
advisory itu mengenai v3/v5/v6 saat argumen `buf` diberikan — jadi praktis tidak
tereksploitasi di sini. Memaksa mayor baru tetap berisiko memecah ekspor Excel,
karena itu ditambahkan `tests/unit/excel.test.ts` yang **benar-benar membuat
berkas xlsx** dan memeriksa tanda tangan zip-nya, bukan sekadar memeriksa tipe.

Tes itu sekaligus mengungkap cacat laten di `namaAman()`: ia hanya membuang satu
tanda hubung di tiap ujung, sehingga masukan bertanda hubung berulang bisa
menghasilkan nama seperti `-DPR-.xlsx`. Sudah diperbaiki; nama departemen nyata
hasilnya tidak berubah.

`npm audit` sekarang: **0 kerentanan**.

## 9. Keadaan gerbang mutu

Setelah perbaikan §8.7–§8.9, seluruh gerbang hijau:

| Perintah | Hasil |
| --- | --- |
| `npm run lint` | **Lulus** (sebelumnya tidak berfungsi sama sekali) |
| `npm run typecheck` | Lulus |
| `npm test` | **328 lulus, 1 dilewati** (13 berkas) |
| `KV_TEST=1 npm test` | Lulus, termasuk uji terhadap Upstash sungguhan |
| `npm run test:e2e` | Lulus (Playwright, memakai Edge bawaan Windows) |
| `npm run build` | Lulus |
| `npm audit` | **0 kerentanan** |

## 10. Yang tidak saya lakukan

- Tidak mengakses, memanggil, atau men-scrape Jarwo (Netlify) maupun
  `phmlaporanharian.tech`. Tidak meminta atau menyimpan kredensial apa pun.
- Tidak mengubah satu baris kode aplikasi.
- Tidak menyentuh `legacy-laravel/` maupun `src/legacy/`.
- Tidak mengarang angka: semua jumlah di §4 dibaca langsung dari penyimpanan,
  dan semua rujukan baris berasal dari berkas yang benar-benar dibaca.
