# Bheesa — asisten data PHM One

Bheesa menjawab pertanyaan tentang data operasional **yang sudah ada di Proto**,
dan hanya membaca. Ia tidak membuat atau mengubah DPR, tidak memetakan laporan
Jarwo, tidak mengubah PO, tidak menyetujui apa pun, dan tidak mengirim pesan.

Catatan nama: dokumen lama [`docs/BEESHA_AI_ARCHITECTURE.md`](../BEESHA_AI_ARCHITECTURE.md)
menjelaskan rancangan "Beesha" untuk modul manufaktur lama (operator, supervisor,
pengiriman) yang kini ada di `src/legacy/`. Bheesa di direktori ini adalah fitur
yang berjalan di aplikasi DPR-MPR sekarang; keduanya tidak berbagi kode.

## Dokumen

| Berkas | Isi |
| --- | --- |
| [`data-inventory.md`](data-inventory.md) | Domain yang tersambung, fungsi baca yang dipakai, kolom yang dikirim ke klien, dan lingkup per role |
| [`metrics.md`](metrics.md) | Katalog metrik: rumus, satuan, tempat hitung, dan status ketersediaan |
| [`qa-checklist.md`](qa-checklist.md) | Pemeriksaan manual sebelum demo |
| [`roadmap.md`](roadmap.md) | Yang sengaja belum dikerjakan, beserta keputusan yang masih ditunggu |

Acuan kebutuhan: [`SPEC_ASISTEN_ANALITIK_PHM.md`](../../SPEC_ASISTEN_ANALITIK_PHM.md),
audit dan rencana di [`docs/discovery/`](../discovery/).

## Cara membukanya

1. Tombol apung di pojok kanan bawah setiap halaman terautentikasi.
2. Ctrl/⌘ + J.
3. Tombol "Tanya Bheesa" di dashboard.
4. Menu "Bheesa" → halaman penuh `/bheesa`.

## Peta kode

```
src/lib/asisten/
  jawaban.ts        kontrak jawaban (zod), dipakai server dan klien
  kebijakan.ts      domain → izin yang sudah ada di auth/permissions.ts
  config.ts         batas, mode data, domain yang selalu "belum tersedia"
  katalog-metrik.ts definisi metrik berversi
  periode.ts        periode, memakai preset yang sama dengan filter halaman
  perintah.ts       daftar perintah garis miring untuk menu composer
  batas.ts          pembatas laju per pengguna
  server.ts         orkestrator: niat → izin → tool → blok
  niat/             pengenal niat berbasis aturan (tanpa model bahasa)
  alat/             tool baca-saja + proyeksi kolom + registri
  render/           renderer templat (satu-satunya penulis kalimat)
  sumber/proto.ts   adapter ke repository Proto
app/api/bheesa/route.ts     endpoint tunggal
app/(app)/bheesa/page.tsx   halaman penuh
components/asisten/         FAB, panel, composer, blok, riwayat
```

## Aturan yang dijaga uji

| Aturan | Uji |
| --- | --- |
| Nol jalur tulis dari kode Bheesa | `tests/unit/bheesa-penjaga.test.ts` |
| Fixture gaya Jarwo tidak bisa dipanggil | `tests/unit/bheesa-penjaga.test.ts` |
| Tidak ada rujukan ke situs Jarwo eksternal | `tests/unit/bheesa-penjaga.test.ts`, `tests/e2e/bheesa.spec.ts` |
| Angka sama dengan halaman modul pada filter sama | `tests/unit/bheesa-jawaban.test.ts` |
| Kolom sensitif tidak pernah dikirim | `tests/unit/bheesa-jawaban.test.ts` |
| Klarifikasi dan penolakan jujur | `tests/unit/bheesa-niat.test.ts`, `tests/unit/bheesa-jawaban.test.ts` |
| Tombol apung, panel, composer, riwayat | `tests/e2e/bheesa.spec.ts` |

## Hal yang perlu diketahui sebelum mengubahnya

1. **Jangan menambah rumus.** Angka baru harus datang dari fungsi yang juga
   dipakai halaman modulnya, lalu didaftarkan di `katalog-metrik.ts`.
2. **Jangan memanggil `db()` untuk data domain.** Ia memberi seluruh snapshot
   tanpa filter; lingkup baris ada di dalam kueri repository.
3. **Tool baru wajib lewat registri** dan membawa amplop `ToolResult` lengkap.
4. **Proyeksi kolom di `alat/dasar.ts`**, bukan di komponen.
5. **Metrik yang belum punya sumber atau definisi** didaftarkan di
   `TAK_TERSEDIA`, bukan diisi angka pendekatan.
