# Berkas logo PHM

**Satu sumber, sisanya dihasilkan.** Jangan pernah menggambar ulang logo sebagai
SVG atau mengedit berkas turunan satu per satu — bentuk dan warnanya pasti
melenceng dari logo asli.

## Sumber

`logo-phm-asli.png` — berkas logo PHM asli, apa adanya, latar putih boleh ikut.
Berkas ini **tidak** dipakai langsung oleh aplikasi.

> **Belum ada di repositori ini.** Selama berkas itu belum diletakkan di sini,
> `npm run brand:logo` memakai `logo-phm.png` yang sekarang sebagai sumber dan
> mencetak peringatan. Letakkan berkas aslinya, jalankan skripnya, dan seluruh
> turunan di bawah ikut benar tanpa mengubah satu baris kode.

## Menghasilkan turunan

```bash
npm run brand:logo
```

| Berkas | Dipakai di |
| --- | --- |
| `public/brand/logo-phm.png` | komponen `Logo` — sidebar, kartu masuk, surat PO, Bheesa |
| `public/brand/logo-phm-white.png` | watermark latar halaman masuk (`.cap-logo`) |
| `src/app/icon.png` | ikon aplikasi / tab peramban |
| `src/app/apple-icon.png` | ikon layar utama iOS (tile putih: iOS mengabaikan transparansi) |
| `public/favicon.ico` | favicon 16/32/48 |

Latar putih dibuang dengan *flood fill* dari tepi gambar, bukan dengan aturan
"semua piksel putih": logo PHM punya putih **di dalam** bingkai birunya, dan
aturan itu akan melubanginya.
