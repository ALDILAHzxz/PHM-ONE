# Penyimpanan permanen (Upstash Redis) untuk `phmoneproto`

Panduan Fase 3 dari `PERINTAH-DATABASE-UPSTASH.md`, disesuaikan dengan keadaan
nyata: **paket Free Upstash hanya mengizinkan satu database.**

Latar belakangnya ada di [`storage-audit.md`](storage-audit.md). Singkatnya:
driver Upstash (`StoreKv`) sudah siap sejak lama, tetapi `phmoneproto` belum
punya kredensialnya, sehingga aplikasi jatuh ke driver memori dan setiap *lambda*
Vercel menyimpan datanya sendiri-sendiri.

> **Jangan menyalin nilai token atau URL ke mana pun** — bukan ke chat, bukan ke
> berkas yang di-commit, bukan ke tiket. Vercel mengisinya sebagai environment
> variable; Anda tidak perlu melihat isinya.

---

## 1. Keadaan sekarang

| Hal | Nilai |
| --- | --- |
| Database | satu, `phmoneproto-preview` (paket Free) |
| Terhubung ke | Production, Preview, **dan** Development |
| Prefiks data sungguhan | `phm:v1:` |
| Prefiks data buangan | `phm:test:` |

**Konsekuensi yang menentukan semua aturan di bawah:** tidak ada database
terpisah untuk uji coba. Production dan percobaan Anda memakai Redis yang sama.
Satu-satunya pemisah adalah **prefiks key**.

## 2. Aturan yang sudah ditegakkan kode

Semuanya otomatis; tidak ada yang perlu Anda ingat saat bekerja sehari-hari.

| Aturan | Di mana |
| --- | --- |
| Lokal, `vercel dev`, dan uji otomatis memakai driver **memori**, walaupun `.env.local` memuat variabel KV | `pilihStore()` di [`src/lib/data/store/index.ts`](../src/lib/data/store/index.ts) |
| Production & preview **wajib** KV; kredensial kosong menggagalkan permintaan dengan pesan jelas, bukan jatuh diam-diam ke memori | idem |
| Memakai KV di lokal harus diminta eksplisit: `STORAGE_DRIVER=kv` | idem |
| Uji terhadap KV hanya jalan dengan `KV_TEST=1`, wajib prefiks `phm:test:`, dan membersihkan key-nya sendiri | [`tests/unit/kontrak-store.test.ts`](../tests/unit/kontrak-store.test.ts) |
| `kv:reset` hanya mau menghapus di bawah `phm:test:`; prefiks data sungguhan ditolak kecuali diberi `--allow-production` | [`scripts/reset-kv.mjs`](../scripts/reset-kv.mjs) |
| Seed hanya jalan bila penanda `phm:v1:seed:version` belum ada, dikunci `SET NX` | `Instans.isiSeedSekali()` |

Jadi: **tidak ada perintah dalam alur kerja normal yang bisa menghapus data
production.** Yang merusak harus diminta dua kali, dengan bendera eksplisit.

## 3. Periksa environment variable

Buka **Settings → Environment Variables** pada proyek `phmoneproto` dan pastikan
ada, untuk Production, Preview, dan Development:

- `KV_REST_API_URL` dan `KV_REST_API_TOKEN`, **atau**
- `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN`

**Keduanya didukung** — kode membaca `KV_REST_API_*` lebih dulu, lalu
`UPSTASH_REDIS_REST_*` sebagai cadangan ([`kv.ts`](../src/lib/data/store/kv.ts),
`NAMA_ENV_KV`). Tidak perlu mengganti nama apa pun di dashboard, dan tidak perlu
memberi tahu saya nama yang mana: `/api/health/storage` akan melaporkannya
sendiri (§6).

Yang perlu diperhatikan: **jangan sampai hanya salah satu dari pasangan itu
terisi.** URL ada tetapi token kosong membuat kredensial dianggap tidak lengkap
dan pesan galatnya akan menyebut persis pasangan mana yang bolong.

### 3.1 Sekalian periksa `SESSION_SECRET`

Pastikan **`SESSION_SECRET` ada sebagai environment variable** untuk Production
dan Preview, dengan nilai tetap (minimal 32 karakter acak).

Ini masalah terpisah yang gejalanya mirip. Bila tidak diset,
[`scripts/ensure-env.mjs`](../scripts/ensure-env.mjs) membuatnya **acak** saat
build, jadi setiap deployment memakai rahasia berbeda dan **semua cookie sesi
gugur setiap kali Anda deploy** — semua orang tiba-tiba logout, dan itu akan
terlihat seperti "datanya hilang lagi" walaupun Upstash sudah benar.

Membuat nilainya di komputer Anda:

```powershell
# PowerShell
-join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) })
```

## 4. Tarik env ke lokal (opsional)

```bash
vercel link            # bila belum ter-link ke phmoneproto
vercel env pull .env.local
```

`.env.local` sudah tercakup `.gitignore` (`.env*.local` dan `.env*`, dengan
pengecualian `!.env.example`). Jangan menghapus pola itu.

Setelah ini `.env.local` memuat kredensial Upstash, **tetapi `npm run dev` tetap
memakai driver memori.** Itu disengaja: database itu dipakai production. Untuk
sengaja memakainya, lihat §7.

## 5. Redeploy

**Environment variable baru tidak berlaku untuk deployment yang sudah ada.**

Dashboard → **Deployments** → deployment teratas → menu `…` → **Redeploy**.

## 6. Pastikan berhasil

```
https://<deployment>/api/health/storage
```

Tanpa sesi, jawabannya sengaja ringkas:

```json
{ "driver": "kv", "ok": true }
```

Masuk sebagai Administrator lalu buka URL yang sama untuk melihat rinciannya —
nama env yang terpakai, prefiks key, dan pesan galat bila ada:

```json
{ "driver": "kv", "ok": true, "diminta": null,
  "env": "KV_REST_API_URL + KV_REST_API_TOKEN", "prefiks": "phm:v1" }
```

Endpoint ini tidak memuat snapshot database — hanya satu kunci ber-TTL 10 detik —
jadi tetap bisa dipakai justru ketika datanya sendiri bermasalah. Tidak pernah
ada URL, token, atau isi data di jawaban mana pun.

Lalu uji singkat secara manual:

1. Buat satu akun di `/admin/pengguna`, refresh beberapa kali → akun tetap ada.
2. Buat satu DPR, buka ulang URL detailnya → ketemu, bukan "Laporan tidak
   ditemukan".
3. Klik "Tandai semua dibaca" di Notifikasi, buka dari browser lain → tetap
   terbaca.
4. Buka satu DPR di dua tab, ubah di keduanya → satu berhasil, satu mendapat
   "Laporan ini baru saja diubah orang lain…".

Checklist lengkapnya ada di `PERINTAH-DATABASE-UPSTASH.md` §5.3.

## 7. Memakai KV dari lokal (uji multi-instance)

Hanya bila memang diperlukan, dan **selalu dengan prefiks `phm:test:`** supaya
tidak menyentuh data production:

```bash
npm run build

# Terminal 1
STORAGE_DRIVER=kv KV_PREFIX=phm:test:sim PORT=3001 npm run start
# Terminal 2
STORAGE_DRIVER=kv KV_PREFIX=phm:test:sim PORT=3002 npm run start
```

Keduanya kini satu penyimpanan: buat akun di `:3001` lalu masuk di `:3002`; buat
DPR di `:3001` lalu buka di `:3002`; tandai dibaca di `:3001` lalu refresh
`:3002`. Semuanya harus konsisten.

Bereskan setelah selesai:

```bash
npm run kv:reset -- --confirm --prefix phm:test:sim
```

Uji kontrak terhadap KV sungguhan:

```bash
KV_TEST=1 npm test        # memakai phm:test:<uuid>, bersih sendiri
```

## 8. Perintah operasional

| Perintah | Guna |
| --- | --- |
| `npm run kv:seed` | Lihat keadaan penanda seed. Hanya membaca. Prefiks data sungguhan butuh `--allow-production`. |
| `npm run kv:reset -- --confirm` | Hapus `phm:test:*`. Memakai SCAN, bukan KEYS, dan tidak pernah FLUSHDB. |
| `npm run kv:reset -- --confirm --prefix phm:test:sim` | Hapus satu prefiks uji saja. |

`kv:seed` **tidak** menyalin ulang data demo; aplikasi melakukannya sendiri
dengan aman pada permintaan pertama. Alasan teknisnya ada di komentar
[`scripts/seed-kv.mjs`](../scripts/seed-kv.mjs).

---

## Kalau ada yang tidak berjalan

| Gejala | Kemungkinan sebab |
| --- | --- |
| `/api/health/storage` → `driver: "memory"` di production | `STORAGE_DRIVER=memory` tersetel di Vercel. Hapus variabel itu. |
| `/api/health/storage` → `503 {"driver":null}` | Kredensial KV kosong atau terisi separuh. Masuk sebagai ADMIN untuk melihat pesan lengkapnya, atau cek log Vercel. |
| `driver: "kv"`, `ok: false` | URL/token terisi tapi salah, atau databasenya sudah dihapus di Upstash. |
| Halaman memberi 500 setelah deploy | Memang perilaku yang diinginkan bila kredensial KV hilang: lebih baik gagal keras daripada diam-diam kehilangan data. Log memuat pesan `GalatPenyimpanan` yang menyebut variabel yang harus diisi. |
| Semua pengguna logout setiap deploy | `SESSION_SECRET` belum diset sebagai env var — lihat §3.1. |
| Aplikasi lambat setelah Upstash aktif | Region database jauh dari region function Vercel (Settings → Functions). |
| Data uji tercampur data sungguhan | Prefiks `KV_PREFIX` lupa diset saat memakai `STORAGE_DRIVER=kv`. Lihat §7. |

## Catatan jangka panjang

Satu database Upstash Free cukup untuk prototipe dan UAT, tetapi production dan
pengujian berbagi tempat — pemisahnya hanya prefiks. Begitu aplikasi dipakai
sungguhan, dua hal yang layak dinaikkan lebih dulu: database terpisah untuk
preview, dan (bila relasi serta audit makin berat) PostgreSQL lewat Neon atau
Supabase. Karena kontrak `DataStore` sudah terpisah dari drivernya, migrasi nanti
cukup dengan menambah driver baru tanpa mengubah pemanggilnya.
