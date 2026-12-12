# PHM One — Sistem Operasi Manufaktur PT Putra Hatim Mandiri (Next.js Edition)

Aplikasi operasional manufaktur terpadu untuk PT Putra Hatim Mandiri, dibangun menggunakan **Next.js 15 (App Router)**, **React 19**, **TypeScript**, dan **Tailwind CSS**.

---

## 🔗 Link Resmi Demo

**https://phmoneproto.vercel.app**

Satu link ini adalah alamat resmi demo PHM One. Gunakan ini untuk evaluasi,
presentasi, dan pelaporan bug — jangan membagikan URL deployment lain.

| Hal | Keterangan |
| :--- | :--- |
| Alamat resmi | `https://phmoneproto.vercel.app` (proyek Vercel `phmoneproto`) |
| Cadangan | `https://phm-one-sand.vercel.app` (proyek Vercel `phm-one`) — isi kode sama, dipakai hanya bila alamat resmi bermasalah |
| Cara memperbarui | Push ke branch `main` di GitHub. Kedua proyek tersambung ke repo, jadi deploy berjalan otomatis; **tidak** perlu `vercel --prod` manual |
| Data | Kedua alamat memakai database Upstash yang sama dengan prefiks key berbeda (`KV_PREFIX`), jadi datanya terpisah dan tidak saling menimpa |

---

## 🚀 Panduan Kredensial Akun Demo (Login)

Tampilan login **tidak lagi menggunakan tombol masuk cepat satu-klik** sesuai permintaan. Pengguna masuk menggunakan **Nomor Induk Karyawan (NIK)** dan **Kata Sandi (Password)**.

Berikut adalah daftar akun dummy yang dapat digunakan untuk evaluasi & demonstrasi:

| Peran (Role) | Nama Karyawan | Nomor Induk (NIK) | Kata Sandi | Halaman Utama |
| :--- | :--- | :--- | :--- | :--- |
| **Operator Produksi** | Ahmad Fauzi | `PHM-OP-001` | `operator123` | `/operator/tugas` |
| **Supervisor Produksi** | Siti Rahayu | `PHM-SPV-001` | `supervisor123` | `/supervisor/pemeriksaan` |
| **Admin Pesanan** | Dewi Kartika | `PHM-ADM-001` | `admin123` | `/pesanan` |
| **PPIC (Perencanaan)** | Agus Wijaya | `PHM-PPIC-001` | `ppic123` | `/perencanaan` |
| **Petugas Gudang** | Rudi Hartono | `PHM-GDG-001` | `gudang123` | `/pengiriman` |
| **Driver Pengiriman** | Joko Prasetyo | `PHM-DRV-001` | `driver123` | `/driver/pengiriman` |
| **Pimpinan / Manajemen** | Hartono Putra | `PHM-MGT-001` | `manajer123` | `/dashboard` |
| **Administrator Sistem** | Rizki Permana | `PHM-SYS-001` | `sysadmin123` | `/sistem/pengguna` |

> **Catatan Demo:** Tersedia juga kata sandi universal `demo1234` untuk semua akun di atas.

---

## 🛠️ Fitur Utama Aplikasi

1. **Otentikasi & Otorisasi Berbasis Peran (RBAC):**
   - Mendukung 8 peran manufaktur berbeda dengan akses menu dan halaman yang disesuaikan.
   - Fitur penggantian peran aktif (*role switcher*) untuk ke akun multi-role. 

2. **Lini Operator Produksi:**
   - Melihat daftar tugas aktif yang dialokasikan PPIC.
   - Formulir pelaporan hasil pengerjaan mesin (`/operator/catat-hasil`) dengan pengecekan batas overproduksi dan kategori kendala teknis.
   - Riwayat pelaporan dengan status verifikasi *real-time*.

3. **Verifikasi Supervisor (QC):**
   - Antrean verifikasi laporan (`/supervisor/pemeriksaan`). Supervisor dapat menyetujui atau menolak laporan operator beserta alasannya.
   - Pencegahan *self-review* (supervisor tidak dapat memverifikasi laporannya sendiri).
   - *Rule* ketat PHM: **Dilaporkan ≠ Terverifikasi**.

4. **Pesanan & Perencanaan (PPIC):**
   - Perekaman Purchase Order mitra (`/pesanan`).
   - Penerbitan Work Order (WO) dari pesanan (`/perencanaan/work-order`).
   - Alokasi penugasan stasiun mesin dan shift operator (`/perencanaan/penugasan`).

5. **Gudang & Ekspedisi Logistik:**
   - Penerbitan Surat Jalan resmi hanya dari stok produk yang terverifikasi QC (`/pengiriman/catat`).
   - Pelacakan status pengiriman supir: *Muat Barang* → *Dalam Perjalanan* → *Terkirim* (`/driver/pengiriman`).

6. **Asisten AI Beesha (Built-in):**
   - Chatbot interaktif berbahasa Indonesia untuk menanyakan status tugas, ringkasan KPI pabrik, antrean verifikasi, dan jadwal armada pengiriman.

---

## 📦 Menjalankan di Komputer Lokal

Butuh **Node.js 22.12+, 24, atau 26**. Node 25 (dan versi ganjil lain) tidak
didukung Vitest 5 / Vite 8.

```bash
# Instal dependensi sesuai lockfile (dianjurkan daripada `npm install`)
npm ci

# Jalankan server pengembangan (port 3000)
npm run dev

# Kompilasi build produksi
npm run build

# Jalankan server produksi
npm start
```

Buka [http://localhost:3000](http://localhost:3000). Kredensial demo ada di
bagian atas berkas ini.

**Penyimpanan di lokal selalu driver memori**, walaupun `.env.local` memuat
kredensial Upstash. Itu disengaja: hanya ada satu database Upstash dan dipakai
production, jadi pekerjaan sehari-hari tidak menyentuhnya. Rinciannya di
[`docs/setup-storage.md`](docs/setup-storage.md).

### Gerbang mutu

```bash
npm run lint        # ESLint (flat config)
npm run typecheck   # tsc --noEmit
npm test            # unit test (Vitest)
npm run test:e2e    # end-to-end (Playwright, memakai Edge bawaan Windows)
```

`npm run test:e2e` membuat build produksi sendiri dan menjalankan server di port
3100. Jalankan `npm run build` lebih dulu bila belum pernah.

Menguji terhadap Upstash sungguhan bersifat opsional dan memakai prefiks
`phm:test:` yang dibersihkan sendiri:

```bash
KV_TEST=1 npm test
```

### Kalau ada yang tidak jalan

| Gejala | Sebab dan penyelesaian |
| --- | --- |
| `npm test` gagal memuat seluruh berkas uji dengan "Vitest failed to find the runner" | Sudah ditangani `scripts/test.mjs`, yang menormalkan huruf drive Windows. Kalau masih terjadi, pastikan menjalankannya lewat `npm test`, bukan `npx vitest` langsung. |
| `npm ci` menolak dengan `EUSAGE` / lockfile tidak sinkron | `git checkout -- package-lock.json` lalu ulangi. |
| Peringatan `EBADENGINE` saat install | Versi Node tidak didukung. Pakai Node 24 LTS atau 26. |
| Halaman memberi 500 sesudah deploy, log menyebut `GalatPenyimpanan` | Kredensial Upstash belum lengkap di environment itu. Lihat [`docs/setup-storage.md`](docs/setup-storage.md). |
| Semua pengguna logout setiap deploy | `SESSION_SECRET` belum diset sebagai environment variable di Vercel. |

---

## ☁️ Panduan Deploy ke Vercel

1. Buka [https://vercel.com/new](https://vercel.com/new)
2. Hubungkan repository: `https://github.com/ALDILAHzxz/PHM-ONE`
3. Framework **Next.js** terdeteksi otomatis.
4. **Sebelum deploy, siapkan environment variable berikut** —
   langkah lengkapnya di [`docs/setup-storage.md`](docs/setup-storage.md):

   | Variabel | Guna |
   | --- | --- |
   | `KV_REST_API_URL` + `KV_REST_API_TOKEN` | Penyimpanan Upstash Redis. **Wajib** di Production dan Preview; tanpa ini aplikasi gagal dengan pesan jelas, bukan jatuh diam-diam ke memori. |
   | `SESSION_SECRET` | Kunci penanda tangan cookie sesi, minimal 32 karakter acak dan **tetap**. Bila tidak diset, nilainya dibuat acak setiap build sehingga semua pengguna logout setiap deploy. |
   | `DEMO_MODE` | `true` menyalakan banner demo dan kredensial demo. |

5. Klik **Deploy**, lalu buka `/api/health/storage` untuk memastikan jawabannya
   `{"driver":"kv","ok":true}`.

> Koreksi dokumen: versi sebelumnya berkas ini menyatakan deploy tidak
> memerlukan database eksternal. Itu sudah tidak benar. Tanpa Upstash, setiap
> *instance* Vercel menyimpan datanya sendiri di memori, sehingga akun dan
> laporan yang baru dibuat tampak hilang. Latar belakangnya di
> [`docs/storage-audit.md`](docs/storage-audit.md).

---

## 🏛️ Arsip Versi Laravel

Seluruh kode sumber versi awal (Laravel 13 + Livewire 4) tetap tersimpan rapi di dalam direktori `legacy-laravel/` dan di commit history Git.
