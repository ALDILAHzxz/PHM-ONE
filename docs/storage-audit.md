# Audit lapisan penyimpanan — PHM One (`phmoneproto`)

Tanggal: **2026-12-03** · Branch: `feat/persistent-storage-upstash` · Fase 1 dari
`PERINTAH-DATABASE-UPSTASH.md`. **Belum ada kode yang diubah.**

> Ringkasan paling penting lebih dulu: penyebab ketiga masalah memang benar
> seperti dugaan — di Vercel aplikasi berjalan dengan driver **memori**. Tetapi
> alasannya bukan desain kode yang buruk. Driver `StoreKv` sudah ditulis dengan
> benar (per-entitas, seed terkunci, atomik per transaksi) dan sudah ada uji
> kontraknya untuk dua driver. Yang belum ada hanyalah **kredensial Upstash di
> Vercel**, ditambah satu lubang desain: bila kredensial itu kosong, aplikasi
> **diam-diam** jatuh ke memori tanpa menggagalkan apa pun. Akibatnya banyak
> pekerjaan Fase 2 di dokumen perintah sudah selesai, dan sisanya lebih sedikit
> dari yang diperkirakan. Rinciannya di §9.

---

## 1. Kontrak store

Satu antarmuka, `DataStore`, di [`src/lib/data/store/driver.ts`](../src/lib/data/store/driver.ts).
Diimplementasikan oleh `StoreMemory` ([memory.ts](../src/lib/data/store/memory.ts))
dan `StoreKv` ([kv.ts](../src/lib/data/store/kv.ts)). **Semua method `async`.**

| Method | Tanda tangan | Guna |
| --- | --- | --- |
| `jenis` | `readonly 'memory' \| 'kv'` | Penanda driver (properti, bukan method) |
| `bacaRev` | `() => Promise<number>` | Nomor revisi; `0` bila belum pernah diisi |
| `bacaSemua` | `() => Promise<{ rev: number; data: DataMentah }>` | Muat seluruh snapshot |
| `tulis` | `(ops: Operasi[]) => Promise<number>` | Terapkan operasi + naikkan revisi, atomik; mengembalikan revisi baru |
| `versiSeed` | `() => Promise<string \| null>` | Penanda seed sudah dijalankan |
| `isiUlang` | `(data: DataMentah, versi: string) => Promise<number>` | Kosongkan + isi ulang + catat versi seed |
| `kunci` | `(nama: string, detik: number) => Promise<boolean>` | Kunci antar instance (`SET NX EX`) |
| `lepas` | `(nama: string) => Promise<void>` | Lepas kunci |
| `bacaThumb` | `(id: string) => Promise<string \| null>` | Baca satu pratinjau foto (tidak ikut snapshot) |

`Operasi` = `{ koleksi, id, nilai: string | null }`, dengan `nilai: null` berarti
hapus. Jadi kontraknya memang **per entitas**, bukan per-database.

## 2. Pemilihan driver

[`index.ts:352-356`](../src/lib/data/store/index.ts#L352-L356):

```ts
function pilihStore(): DataStore {
  const k = kredensialKv();
  if (process.env.PHM_STORE !== 'memory' && k) return new StoreKv(new Redis({ ... }));
  return new StoreMemory();
}
```

`kredensialKv()` ([kv.ts:144-148](../src/lib/data/store/kv.ts#L144-L148)) membaca,
dengan urutan ini:

1. `KV_REST_API_URL` → bila kosong `UPSTASH_REDIS_REST_URL`
2. `KV_REST_API_TOKEN` → bila kosong `UPSTASH_REDIS_REST_TOKEN`

Nama `STORAGE_DRIVER` yang disebut dokumen perintah **tidak ada**; yang ada
`PHM_STORE`, dan ia hanya mengenal satu nilai (`memory`) untuk memaksa memori.

**Yang terjadi bila env kosong:** jatuh ke `StoreMemory` **tanpa suara** — tanpa
error, tanpa peringatan konsol, di environment apa pun termasuk production.
Satu-satunya tanda adalah banner UI, dan itu pun hanya untuk peran ADMIN:

- [`index.ts:375-376`](../src/lib/data/store/index.ts#L375-L376) — `penyimpananBersamaHilang()` bernilai benar hanya di `VERCEL_ENV` production/preview.
- [`src/app/(app)/layout.tsx:26`](../src/app/%28app%29/layout.tsx#L26) — `peringatanPenyimpanan={user.role === 'ADMIN' && penyimpananBersamaHilang()}`.

Pengguna non-admin tidak melihat apa pun, dan proses tetap menerima permintaan
tulis seolah data akan tersimpan.

Klien Redis dibuat **sekali** per proses: `instans()` menyimpannya di
`globalThis.__phmInstans` ([index.ts:358-360](../src/lib/data/store/index.ts#L358-L360)),
jadi butir "singleton" di perintah §2.4.4 sudah terpenuhi.

## 3. Cara `StoreKv` menyimpan data

**Bukan satu blob JSON besar.** Satu Redis HASH per koleksi, satu field per
entitas ([kv.ts:31-36](../src/lib/data/store/kv.ts#L31-L36)):

```
phm:v1:rev              (STRING, INCR)  -> nomor revisi
phm:v1:seed:version     (STRING)        -> penanda + versi seed
phm:v1:k:<koleksi>      (HASH)          -> field = id entitas, value = JSON entitas
phm:v1:lock:<nama>      (STRING NX EX)  -> kunci antar instance
```

Koleksinya didaftar di [`driver.ts:8-13`](../src/lib/data/store/driver.ts#L8-L13);
`thumbs` punya hash sendiri tapi sengaja tidak ikut dimuat ke snapshot karena
besar.

**Penulisan.** `tulis()` ([kv.ts:60-89](../src/lib/data/store/kv.ts#L60-L89))
mengelompokkan operasi menjadi `HSET`/`HDEL` per koleksi di dalam satu `MULTI`,
memecahnya bila melewati ~700 KB, dan menaikkan `phm:v1:rev` dengan `INCR` di
potongan terakhir. Jadi dua permintaan yang menyentuh **entitas berbeda** tidak
saling menimpa, karena masing-masing hanya menulis field miliknya.

**Risiko *lost update* yang masih ada.** Bukan di driver, tapi di `Instans`
([index.ts:247-348](../src/lib/data/store/index.ts#L247-L348)). Setiap proses
memegang snapshot seluruh database di RAM dan menulis **selisih** antara snapshot
sekarang dan yang terakhir tersimpan (`selisih()`,
[index.ts:230-237](../src/lib/data/store/index.ts#L230-L237)). Pola itu:

- **aman** bila dua instance mengubah entitas yang berbeda — sudah ada tesnya,
  [`datastore.test.ts:156`](../tests/unit/datastore.test.ts#L156);
- **last-write-wins tanpa peringatan** bila dua instance mengubah **entitas yang
  sama**. Tidak ada kolom `version` di entitas mana pun (pencarian `version` di
  `src/lib/types.ts` hanya menemukan `sessionVersion` milik `Credential`), dan
  tidak ada *compare-and-set*. Ini butir perintah §2.2 yang belum dikerjakan.

Mitigasi yang sudah ada: sebelum setiap aksi tulis, `pastikan()` membaca
`phm:v1:rev` (1 perintah) dan memuat ulang bila instance lain sudah menulis
([index.ts:263-270](../src/lib/data/store/index.ts#L263-L270)); sesudah menulis,
bila revisi melompat, snapshot ditandai usang agar dimuat ulang pada permintaan
berikutnya ([index.ts:304](../src/lib/data/store/index.ts#L304)). Jendela
balapannya kecil, tapi nyata.

**Seed sudah aman.** `isiSeedSekali()`
([index.ts:278-290](../src/lib/data/store/index.ts#L278-L290)) mengambil kunci
`SET phm:v1:lock:seed NX EX 60`, lalu **memeriksa ulang** `versiSeed()` masih
`null` sebelum mengisi; instance yang tidak dapat kunci menunggu sampai 10 detik.
Jadi seed **tidak** menimpa data pada cold start — sudah ada tesnya,
[`datastore.test.ts:134`](../tests/unit/datastore.test.ts#L134). Butir perintah
§2.3 pada praktiknya sudah terpenuhi.

## 4. Daftar entitas

Semua tulis masuk lewat satu pintu: `POST /api/aksi/[nama]` → `REGISTRI` →
service → `tulisDb()` ([route.ts:36](../src/app/api/aksi/%5Bnama%5D/route.ts#L36)).
Semua baca lewat `src/lib/data/repositories/*` setelah `pastikanDb()`.

| Koleksi | Penulis | Pembaca |
| --- | --- | --- |
| `departments`, `sections`, `locations`, `machines`, `categories` | `services/admin.ts` (`simpanMaster`, `statusMaster`, `hapusMaster`) | `repositories/master.ts`, `reports.ts`, `admin.ts` |
| `users` | `services/admin.ts` (`simpanPengguna`, `statusPengguna`), `registri` (`tur.selesai`) | `auth/session.ts`, `auth/permissions.ts`, `repositories/admin.ts`, `master.ts`, `mpr.ts`, `notifications.ts`, `reports.ts` |
| `credentials` | `services/admin.ts` (`bukaKunci`, `resetSandi`), `services/auth.ts` (`gantiSandi`, hitung gagal) | `auth/session.ts` (verifikasi `sessionVersion`) |
| `attempts` | `services/auth.ts` | `services/auth.ts` |
| `reports` | `services/reports.ts` (buat, ubah, mulai, tunggu, lanjut, ajukan, validasi, tolak, batal, arsip, koreksi) | `repositories/reports.ts`, `dashboard.ts`, `mpr.ts`, `po.ts`, `notifications.ts` |
| `history` | `services/reports.ts` (`catat`) | `repositories/reports.ts`, `mpr.ts` |
| `media` | `services/reports.ts` (`simpanMedia`, `hapusMedia`) | `repositories/reports.ts`, `api/media/[id]` |
| `thumbs` | `services/reports.ts` | `api/media/[id]` lewat `bacaThumb()` |
| `reactions` | `services/lain.ts` (`apresiasi`) | `repositories/reports.ts`, `mpr.ts` |
| `subscriptions` | `services/lain.ts` (`langganan`) | `repositories/notifications.ts`, `reports.ts` |
| `jarwo` | `services/jarwo.ts` (`petakan`), `services/reports.ts` | `repositories/jarwo.ts`, `auth/permissions.ts` |
| `notifications` (termasuk `readAt` per notifikasi) | `repositories/notifications.ts` (`beritahu`, `tandaiDibaca`) | `repositories/notifications.ts`, `api/notifikasi`, `api/ringkasan` |
| `notifPrefs` | `repositories/notifications.ts` (`simpanPreferensi`) | idem |
| `pos` | `services/po.ts` | `repositories/po.ts` |
| `audit` | `repositories/audit.ts` (`catatAudit`) | `repositories/audit.ts`, `api/export/audit` |
| `meta` (`settings`, `overdueChecked`) | `services/lain.ts`, `repositories/notifications.ts` | idem |

**Catatan penting soal status baca notifikasi:** sumber kebenarannya **sudah di
server** — `readAt` adalah kolom pada entitas `Notification`, ditulis oleh
`tandaiDibaca()` ([notifications.ts:79-87](../src/lib/data/repositories/notifications.ts#L79-L87))
di dalam `tulisDb()`. Jadi butir perintah §2.5 ("status baca harus disimpan di
server") sudah benar sejak awal. Yang bermasalah adalah lapisan di atasnya — §5.

## 5. Data yang tidak lewat store

| Tempat | Isi | Dampak |
| --- | --- | --- |
| [`PanelNotifikasi.tsx:53-72`](../src/components/layout/PanelNotifikasi.tsx#L53-L72) | `localStorage['phm_notif_dibaca_v1']` — cache `readAt` per notifikasi, dipakai di [:84-93](../src/components/layout/PanelNotifikasi.tsx#L84-L93) untuk menambal jawaban server | **Per-browser, per-perangkat.** Membuat status baca *tampak* bertahan di satu browser sambil masalah servernya tetap ada. Di browser atau perangkat lain tetap "belum dibaca". |
| [`Shell.tsx`](../src/components/layout/Shell.tsx) (belum di-commit) | `baruBacaSampai` — jendela 8 detik yang menahan `/api/ringkasan` agar tidak menimpa hitungan notifikasi | Band-aid yang sama, hanya di memori tab. |
| [`index.ts:378-382`](../src/lib/data/store/index.ts#L378-L382) | `let urut = 0`, penghitung modul untuk `idBaru()` | **Aman.** Id digabung `Date.now()` + 3 byte acak, jadi tetap unik lintas instance. |
| [`client/media.ts:23`](../src/lib/client/media.ts#L23), [`client/url.ts:7`](../src/lib/client/url.ts#L7), `FormPo.tsx:41`, `Toast.tsx:23` | Blob URL & penghitung UI | **Aman.** Murni state tampilan. |
| `src/legacy/context/*.tsx` | `AuthContext` / `OperationsContext` menyimpan seluruh data operasi di `localStorage` | Hanya dipakai route group `(legacy)` (modul manufaktur di belakang `NEXT_PUBLIC_FEATURE_MANUFAKTUR=false`). Di luar lingkup perintah ini. |

Kedua band-aid di baris 1–2 adalah **gejala**, bukan penyebab. Keduanya layak
dihapus setelah penyimpanan bersama hidup, supaya tidak menutupi kesalahan
berikutnya.

## 6. Sesi dan autentikasi

Sesi **tidak** disimpan di store. Yang dipakai adalah **cookie bertanda tangan
HMAC-SHA256**: `phm_sesi`, dibentuk `tandaTangani()` dan diperiksa `verifikasi()`
di [`auth/token.ts:49-70`](../src/lib/auth/token.ts#L49-L70), dengan kunci
`SESSION_SECRET`. Klaimnya memuat `uid`, `role`, `ver`, `exp`, `seen`.

Tetapi sesi **divalidasi ulang terhadap store** pada setiap permintaan
([`session.ts:19-21`](../src/lib/auth/session.ts#L19-L21)):

```ts
const u = db().users.find((x) => x.id === klaim.uid);
const kred = db().credentials.get(klaim.uid);
if (!u || !kred || u.status === 'INACTIVE' || kred.sessionVersion !== klaim.ver) return null;
```

Inilah jembatan yang mengubah "data hilang" menjadi "tidak bisa masuk": dengan
driver memori, akun yang baru dibuat tidak ada di instance lain, `u` menjadi
`undefined`, dan sesinya ditolak.

Satu risiko terpisah yang perlu dicatat: `SESSION_SECRET` **dibuat acak** oleh
[`scripts/ensure-env.mjs:12`](../scripts/ensure-env.mjs#L12) bila belum diset, dan
ditulis ke `.env.local` saat `npm run build`. Bila nilai itu tidak diset eksplisit
sebagai environment variable di Vercel, setiap deployment memakai rahasia berbeda,
sehingga **semua cookie sesi gugur setiap deploy**. Perlu dipastikan di Fase 3.

## 7. Dependensi

`@upstash/redis` **sudah ada** di `package.json` (`^1.41.1`) dan terpasang di
`node_modules` pada versi **1.41.1**. Tidak perlu menambah paket.

## 8. Bukti penyebab

### 8.1 Driver yang aktif di Vercel adalah memori

`.env.local` di mesin ini — hasil `vercel env pull` dari proyek `phmoneproto`
(masih memuat `VERCEL_OIDC_TOKEN`) — hanya memuat empat kunci:
`VERCEL_OIDC_TOKEN`, `SESSION_SECRET`, `DEMO_MODE`,
`NEXT_PUBLIC_FEATURE_MANUFAKTUR`. **Tidak ada** `KV_REST_API_URL`,
`KV_REST_API_TOKEN`, `UPSTASH_REDIS_REST_URL`, maupun
`UPSTASH_REDIS_REST_TOKEN`. (Nilai tidak dicatat di dokumen ini.)

Karena itu `kredensialKv()` mengembalikan `null` → `pilihStore()` memilih
`StoreMemory` → setiap *lambda* Vercel punya salinan datanya sendiri, dan salinan
itu hilang pada setiap cold start.

### 8.2 Bukti dari production

Berkas di `qa-audit-2026-12-01/` (uji terhadap `https://phmoneproto.vercel.app`,
1 Desember 2026) merekam ketiga masalah secara langsung:

- **`dpr-audit.json`** — `POST /api/aksi/report.create` menjawab
  `200 {"ok":true,"data":{"id":"r-mx4xdiop3j86fc44","reportNumber":"DPR-202612-0010"}}`,
  lalu halaman `/reports/r-mx4xdiop3j86fc44` menampilkan `"notFoundShown": true`
  pada pembukaan pertama **dan** tiga kali reload berikutnya; pencarian
  `?q=DPR-202612-0010` → `"found": false`; dari akun PIC lain →
  `"inMyProblem": false, "missingOnDirectDetail": true`.
- **`cek-pengguna.json`** — `POST /api/aksi/admin.user.save` menjawab `200`, form
  mengonfirmasi pembuatan, tetapi `/admin/pengguna?q=QA-AUDIT-088F43` membalas
  `"count": 0, "empty": true` ("0 pengguna ditemukan").

Pola jawaban `200` lalu data tidak ditemukan adalah tanda khas tulisan yang
mendarat di instance lain.

### 8.3 Masalah 1 — akun hilang setelah refresh

`simpanPengguna()` ([admin.ts:155-163](../src/lib/services/admin.ts#L155-L163))
menulis ke `db().users` dan `db().credentials`, lalu `tulisDb()` memanggil
`simpan()` yang mengirimnya ke `StoreMemory` — hanya RAM instance itu. Permintaan
berikutnya mendarat di instance lain, yang mengisi snapshotnya dari `seedDb()`.
Akun baru tidak ada di sana, dan `session.ts:19-21` menolak sesinya.

### 8.4 Masalah 2 — DPR "Laporan tidak ditemukan"

Jalur yang sama: `buatLaporan()`
([reports.ts:82-141](../src/lib/services/reports.ts#L82-L141)) mem-`push` ke
`d.reports` dan `d.reportIndex`, jawaban `200` berisi id, lalu klien diarahkan ke
`/reports/<id>`. Permintaan itu bisa mendarat di instance mana pun; yang tidak
punya laporan tersebut membalas "tidak ditemukan" lewat
[`repositories/reports.ts:120`](../src/lib/data/repositories/reports.ts#L120).
Akun PIC lain hampir selalu mengenai instance lain, sehingga selalu gagal.

Catatan tambahan di jalur ini: `nomorBaru()`
([reports.ts:73-78](../src/lib/services/reports.ts#L73-L78)) menghitung nomor DPR
dengan memindai `db().reports` lalu `maks + 1` — tepat pola yang dilarang perintah
§2.2. Dengan memori ia bahkan mengulang nomor dari nol di setiap instance; dengan
KV ia masih bisa menghasilkan nomor kembar bila dua laporan dibuat bersamaan di
dua instance.

### 8.5 Masalah 3 — "Tandai semua dibaca" kembali belum dibaca

`tandaiDibaca()` menulis `readAt` dengan benar ke store, tetapi store-nya memori.
Instance berikutnya memuat notifikasi dari seed dengan `readAt: null`
([index.ts:130](../src/lib/data/store/index.ts#L130)). Cache `localStorage` di
`PanelNotifikasi` menutupi ini di browser yang sama, sehingga gejalanya muncul
tidak konsisten — hilang setelah cache dibersihkan, atau saat dibuka di perangkat
lain.

## 9. Selisih antara dugaan di perintah dan temuan

Sesuai aturan kerja butir 7, ini dilaporkan sebelum kode diubah.

| Dugaan di `PERINTAH-DATABASE-UPSTASH.md` | Temuan |
| --- | --- |
| §0: "`StoreKv` kodenya sudah ada tetapi tidak pernah aktif karena env belum diisi" | **Benar.** Ini penyebab utamanya. |
| §1.3: mungkin satu blob JSON besar, rawan lost update | **Tidak.** Sudah satu HASH per koleksi, satu field per entitas. Lost update hanya mungkin pada **entitas yang sama**, lewat snapshot `Instans`, bukan lewat blob. |
| §2.1: perlu skema key berversi per-entitas | **Sudah ada**, dengan prefix `phm:v1:`. Nama key berbeda dari usulan dokumen (`phm:v1:k:<koleksi>` alih-alih `phm:v1:users`), tapi sifatnya sama. Mengubahnya hanya akan memecah data lama tanpa manfaat. |
| §2.3: seed mungkin menimpa data tiap cold start | **Tidak.** Sudah dikunci `SET NX` + periksa ulang `versiSeed()`, dan ada tesnya. |
| §2.5: status baca "baru dipindah ke cache browser" | **Separuh.** Sumber kebenarannya tetap di server (`readAt` per notifikasi). Cache browser adalah lapisan tambahan di atasnya, bukan penggantinya. |
| §2.6 / §5.1: perlu uji kontrak untuk dua driver | **Sudah ada**, [`tests/unit/datastore.test.ts`](../tests/unit/datastore.test.ts) dengan Redis tiruan; 7 kasus, termasuk seed-sekali dan tulis-bersamaan. |
| §2.2: operasi atomik (NIK unik, nomor urut, CAS) | **Belum.** Ini sisa pekerjaan yang nyata. |

### Yang benar-benar masih harus dikerjakan

1. **(Fase 3, tugas Anda)** Hubungkan Upstash di Vercel. Tanpa ini tidak ada
   perbaikan apa pun — inilah penyebab tunggal ketiga masalah.
2. **(§2.4)** Hilangkan fallback diam-diam: di production/preview, kredensial KV
   yang tidak lengkap harus **menggagalkan** permintaan dengan pesan jelas,
   kecuali driver memori dipilih eksplisit. Tambahkan `STORAGE_DRIVER` sebagai
   nama yang disebut perintah (boleh sebagai alias `PHM_STORE`), dan tulis
   peringatan konsol sekali di lokal.
3. **(§2.2)** Nomor DPR lewat `INCR`, bukan pindai `maks + 1`.
4. **(§2.2)** NIK unik secara atomik (`HSETNX` pada indeks `byNik`).
5. **(§2.2)** `version` + compare-and-set pada entitas yang bisa diedit
   bersamaan (minimal `ProblemReport`), dengan pesan konflik ke UI.
6. **(§2.5)** Hapus cache `localStorage` status baca di `PanelNotifikasi` dan
   jendela 8 detik di `Shell` setelah penyimpanan bersama hidup.
7. **(Fase 4)** `GET /api/health/storage`, `scripts/seed-kv.ts`,
   `scripts/reset-kv.ts`, skrip npm `kv:seed` / `kv:reset`.
8. **(Fase 5)** Tambah kasus uji kontrak yang belum ada: NIK ganda bersamaan,
   20 DPR bersamaan, status baca dibaca dari instance baru.

## 10. Keadaan lint / typecheck / test saat ini

| Perintah | Hasil |
| --- | --- |
| `npm run typecheck` | **Lulus**, tanpa galat. |
| `npm run build` | **Lulus.** |
| `npm test` (`vitest run`) | **Lulus** — bila dijalankan dari path berhuruf drive besar (lihat di bawah). |
| `npm run lint` | **Tidak berfungsi**, sejak sebelum pekerjaan ini. ESLint belum dikonfigurasi di proyek dan `next lint` sudah deprecated; perintahnya berhenti meminta input interaktif. Gerbang mutu yang nyata adalah typecheck, build, dan `npm test`. |

### 10.1 Koreksi: kenapa vitest sempat tidak bisa jalan

Audit versi pertama menyimpulkan penyebabnya **versi Node** — bahwa Node v25.2.1
di luar daftar engine Vite 8 / Vitest 5 (`^22.12.0 || ^24.0.0 || >=26.0.0`).
**Kesimpulan itu salah.** Setelah Node dinaikkan ke v26.12.1, galatnya persis
sama:

```
TypeError: Cannot read properties of undefined (reading 'config')
Error: Vitest failed to find the runner.
```

Penyebab sebenarnya: **kapitalisasi huruf drive pada direktori kerja.**

| Direktori kerja | `npm test` |
| --- | --- |
| `c:\xampp\htdocs\PHM-ONE` (huruf kecil) | gagal, 11 berkas tidak termuat |
| `C:\xampp\htdocs\PHM-ONE` (huruf besar) | **267 lulus, 1 dilewati** |

Node dan Vite memperlakukan `file:///c:/…` dan `file:///C:/…` sebagai dua URL
modul berbeda, sehingga paket `vitest` dimuat **dua kali**: satu salinan dipakai
worker untuk memasang runner, satu lagi diimpor berkas uji. Berkas uji lalu
melihat state yang belum terisi — karena itu "failed to find the runner".

Yang membuktikan ini bukan soal konfigurasi proyek: berkas uji sepele
(`expect(1 + 1).toBe(2)`) dengan config minimal **tanpa alias apa pun** juga
gagal dari path huruf kecil, dan lulus dari path huruf besar.

Peringatan `EBADENGINE` dari npm memang nyata dan ikut membuat diagnosis pertama
terdengar masuk akal, tetapi ia bukan penyebabnya. Node v26.12.1 sekarang
terpasang dan memenuhi daftar engine, jadi peringatan itu hilang — tetapi itu
rapi-rapi saja, bukan perbaikannya.

**Cara menjalankan tes:** pakai `C:` huruf besar. Dari PowerShell dan dari
Explorer memang sudah begitu; beberapa shell POSIX di Windows memulai di `c:`
huruf kecil, dan di situlah masalahnya muncul. CI tidak terkena karena Linux
tidak punya huruf drive.

## 11. Catatan keamanan

- Tidak ada berkas env yang ter-commit; `git ls-files` hanya menemukan
  `.env.example`. `.gitignore` memuat `.env*.local` **dan** `.env*` dengan
  pengecualian `!.env.example` — sudah benar.
- Tidak ada token, URL berkredensial, atau isi `.env*` yang dicatat di dokumen
  ini.
- Ada sisa `.env` dari era Laravel di root (berisi `APP_KEY`, kredensial mail).
  Tidak ter-commit dan tidak dibaca Next.js, tapi sebaiknya dihapus agar tidak
  tertukar. Menunggu izin Anda.
- `legacy-laravel/` tidak dibaca dan tidak diubah.
