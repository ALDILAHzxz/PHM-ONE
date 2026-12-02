# Menghubungkan penyimpanan permanen (Upstash Redis) ke `phmoneproto`

Panduan Fase 3 dari `PERINTAH-DATABASE-UPSTASH.md`. **Langkah di dokumen ini
dijalankan oleh pemilik proyek**, karena butuh akses dashboard Vercel dan
Upstash.

Latar belakangnya ada di [`storage-audit.md`](storage-audit.md). Singkatnya:
driver Upstash (`StoreKv`) sudah siap di kode, tetapi `phmoneproto` belum punya
`KV_REST_API_URL` / `KV_REST_API_TOKEN`, sehingga aplikasi jatuh ke driver memori
dan setiap *lambda* Vercel menyimpan datanya sendiri-sendiri.

> **Jangan menyalin nilai token atau URL ke mana pun** — bukan ke chat, bukan ke
> berkas yang di-commit, bukan ke tiket. Vercel mengisinya sendiri sebagai
> environment variable; Anda tidak perlu melihat isinya.

---

## 1. Buat database production

1. Buka [dashboard Vercel](https://vercel.com/dashboard), pilih proyek
   **`phmoneproto`**, lalu tab **Storage**.
2. Pilih **Upstash** (Redis) dari Marketplace → **Create**.
3. Nama database: **`phmoneproto-prod`**.
4. Region: pilih yang **sama atau terdekat** dengan region function proyek ini.
   Cek dulu di **Settings → Functions → Function Region** pada proyek
   `phmoneproto`. Region yang jauh menambah latensi di setiap permintaan, karena
   setiap permintaan membaca `phm:v1:rev` lebih dulu.
5. Setelah dibuat, hubungkan ke proyek **`phmoneproto`** untuk environment
   **Production** saja.

## 2. Buat database preview

Supaya pengujian tidak mengotori data production:

1. Buat database Upstash kedua, nama **`phmoneproto-preview`**, region sama.
2. Hubungkan ke environment **Preview** **dan** **Development**.

Keduanya harus database yang **berbeda** dari `phmoneproto-prod`. Ini yang
membuat Fase 5 (termasuk `kv:reset`) aman dijalankan.

## 3. Periksa environment variable

Buka **Settings → Environment Variables** pada `phmoneproto` dan pastikan ada:

| Variabel | Production | Preview | Development |
| --- | --- | --- | --- |
| `KV_REST_API_URL` | ✅ prod | ✅ preview | ✅ preview |
| `KV_REST_API_TOKEN` | ✅ prod | ✅ preview | ✅ preview |

Integrasi Upstash kadang memakai nama `UPSTASH_REDIS_REST_URL` /
`UPSTASH_REDIS_REST_TOKEN`. **Keduanya didukung** — kode membaca `KV_REST_API_*`
lebih dulu, lalu `UPSTASH_REDIS_REST_*` sebagai cadangan
([`src/lib/data/store/kv.ts`](../src/lib/data/store/kv.ts)). Tidak perlu
mengganti nama apa pun.

Yang penting: pastikan variabel production menunjuk ke `phmoneproto-prod`, dan
variabel preview/development menunjuk ke `phmoneproto-preview`. **Cukup lihat
kolom environment dan nama database di UI — jangan membuka nilai tokennya.**

### 3.1 Sekalian periksa `SESSION_SECRET`

Di layar yang sama, pastikan **`SESSION_SECRET` ada sebagai environment variable
untuk Production dan Preview**, dengan nilai yang tetap (minimal 32 karakter
acak).

Ini masalah terpisah yang gejalanya mirip. Bila `SESSION_SECRET` tidak diset,
[`scripts/ensure-env.mjs`](../scripts/ensure-env.mjs) membuatnya **acak** saat
build, sehingga setiap deployment memakai rahasia berbeda dan **semua cookie sesi
gugur setiap kali Anda deploy** — semua orang tiba-tiba logout, dan itu akan
terlihat seperti "datanya hilang lagi" walaupun Upstash sudah jalan.

Bila belum ada, buat nilainya di komputer Anda lalu tempel ke Vercel:

```powershell
# PowerShell
-join ((1..32) | ForEach-Object { '{0:x2}' -f (Get-Random -Max 256) })
```

## 4. Tarik env ke lokal (opsional, untuk pengujian Fase 5)

```bash
vercel link            # bila belum ter-link ke phmoneproto
vercel env pull .env.local
```

`vercel env pull` mengambil nilai environment **Development**, jadi `.env.local`
akan menunjuk ke `phmoneproto-preview` — bukan production. Itu yang diinginkan.

`.env.local` sudah tercakup `.gitignore` (`.env*.local` dan `.env*`, dengan
pengecualian `!.env.example`). Jangan menghapus pola itu.

## 5. Redeploy

**Environment variable baru tidak berlaku untuk deployment yang sudah ada.**
Setelah langkah 1–3, jalankan redeploy:

Dashboard → **Deployments** → deployment teratas → menu `…` → **Redeploy**.

Atau dari lokal: `vercel --prod`.

## 6. Pastikan berhasil

Setelah redeploy selesai, buka:

```
https://phmoneproto.vercel.app/api/health/storage
```

Yang diharapkan:

```json
{ "driver": "kv", "ok": true }
```

> Endpoint ini dibuat di Fase 4 dan belum ada saat panduan ini ditulis. Bila
> jawabannya `404`, berarti branch `feat/persistent-storage-upstash` belum
> ter-deploy — itu bukan tanda Upstash gagal.

Pemeriksaan tanpa endpoint itu: masuk sebagai Administrator. Bila banner
peringatan "penyimpanan bersama tidak aktif" **hilang**, driver `kv` sudah
terpakai ([`src/app/(app)/layout.tsx`](../src/app/%28app%29/layout.tsx)).

Lalu uji singkat secara manual:

1. Buat satu akun di `/admin/pengguna`, refresh beberapa kali → akun tetap ada.
2. Buat satu DPR, buka ulang URL detailnya → ketemu, tidak "Laporan tidak
   ditemukan".
3. Klik "Tandai semua dibaca" di Notifikasi, lalu buka dari browser lain →
   tetap terbaca.

Checklist lengkapnya ada di `PERINTAH-DATABASE-UPSTASH.md` §5.3.

## 7. Seed pertama

Tidak ada langkah manual. Permintaan pertama ke database yang masih kosong akan
mengisi data demo sendiri, dikunci `SET phm:v1:lock:seed NX EX 60` dan diperiksa
ulang terhadap `phm:v1:seed:version`, jadi **seed tidak bisa jalan dua kali dan
tidak menimpa data yang sudah ada**
([`src/lib/data/store/index.ts`](../src/lib/data/store/index.ts)).

Bila suatu saat perlu mengosongkan data demo, pakai `npm run kv:reset` (Fase 4),
yang menolak berjalan terhadap production.

---

## Kalau ada yang tidak berjalan

| Gejala | Kemungkinan sebab |
| --- | --- |
| `/api/health/storage` → `driver: "memory"` | Env belum ada di environment itu, atau belum redeploy setelah menambahkannya. |
| `driver: "kv"`, `ok: false` | URL/token terisi tapi salah, atau database sudah dihapus di Upstash. Cek **Storage → phmoneproto-prod** masih hidup. |
| Data preview dan production tercampur | Kedua environment menunjuk database yang sama. Ulangi langkah 2. |
| Semua pengguna logout setiap deploy | `SESSION_SECRET` belum diset sebagai env var — lihat §3.1. |
| Aplikasi lambat setelah Upstash aktif | Region database jauh dari region function. Lihat §1.4. |

## Catatan jangka panjang

Upstash Redis cukup untuk prototipe dan UAT. Bila aplikasi nanti dipakai
sungguhan dengan relasi dan kebutuhan audit yang lebih berat, pertimbangkan
PostgreSQL (Neon atau Supabase lewat Vercel Marketplace). Karena kontrak
`DataStore` sudah terpisah dari drivernya, migrasi nanti cukup dengan menambah
driver baru tanpa mengubah pemanggil.
