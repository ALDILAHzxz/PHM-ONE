# Berkas logo PHM

| Berkas | Isi | Dipakai di |
| --- | --- | --- |
| `logo-phm.svg` | logo asli, warna penuh | komponen `PhmLogo` (`variant="color"`): kartu masuk, ganti sandi, sidebar, header ponsel, Bheesa layar penuh, surat PO |
| `logo-phm-white.svg` | logo asli, putih polos | `LoginWatermark` — pola latar halaman masuk; `PhmLogo variant="white"` |
| `logo-phm.png` | logo asli, latar transparan 1024 px | cadangan raster untuk dokumen/OG image |

Ketiganya hasil *trace* dari berkas logo asli (revisi narasumber, Des 2026):
bentuknya setia, tetapi **bukan** berkas vektor resmi. Bila PT Putra Hatim
Mandiri memberikan vektor resmi (.ai / .svg / .pdf), timpa berkas di folder ini
dengan nama yang sama — kode tidak perlu diubah — lalu jalankan:

```bash
npm run brand:logo
```

Skrip itu hanya **membaca** `logo-phm.svg` dan menghasilkan ikon:

| Berkas turunan | Dipakai di |
| --- | --- |
| `src/app/icon.svg` | ikon tab peramban (tanpa blok `<metadata>`) |
| `src/app/apple-icon.png` | ikon layar utama iOS, 180×180, kotak putih, margin ±12% |
| `public/favicon.ico` | 16/32/48 untuk peramban yang meminta `/favicon.ico` |

Aturan pemakaian: jangan di-*stretch*, jangan diwarnai ulang lewat CSS, jangan
diberi bayangan pada logonya. Di atas latar gelap pakai `PhmLogo tile` (logo
berwarna di kotak putih) atau `variant="white"`.
