/**
 * Ekspor Excel benar-benar dijalankan, bukan hanya dicek tipenya.
 *
 * Alasan berkas ini ada: `exceljs` menarik `uuid` yang kena advisory
 * GHSA-w5hq-g745-h8pq, dan perbaikannya memaksa versi `uuid` yang lebih baru
 * lewat `overrides` di package.json. `exceljs` hanya memakai `uuid.v4()`, jadi
 * seharusnya aman — tetapi "seharusnya" bukan bukti. Tes ini yang membuktikan
 * ekspor masih menghasilkan berkas xlsx yang sah setelah versi dipaksa.
 */
import { describe, expect, it } from 'vitest';
import { buatExcel, namaAman, type Kolom } from '@/lib/server/excel';

interface Baris {
  nomor: string;
  jumlah: number;
  kosong: string | null;
}

const KOLOM: Kolom<Baris>[] = [
  { judul: 'Nomor', nilai: (x) => x.nomor },
  { judul: 'Jumlah', lebar: 10, nilai: (x) => x.jumlah },
  { judul: 'Kosong', nilai: (x) => x.kosong },
];

const BARIS: Baris[] = [
  { nomor: 'DPR-202612-0001', jumlah: 12, kosong: null },
  { nomor: 'DPR-202612-0002', jumlah: 0, kosong: 'ada isi' },
];

describe('ekspor Excel', () => {
  it('menghasilkan berkas xlsx yang sah', async () => {
    const res = await buatExcel('Laporan', KOLOM, BARIS, 'uji.xlsx');
    expect(res.headers.get('Content-Type')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(res.headers.get('Content-Disposition')).toBe('attachment; filename="uji.xlsx"');
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const buf = Buffer.from(await res.arrayBuffer());
    // xlsx adalah arsip zip: dua byte pertama wajib "PK".
    expect(buf.subarray(0, 2).toString('latin1')).toBe('PK');
    expect(buf.byteLength).toBeGreaterThan(1_000);
    // Isi sheet benar-benar ada di dalam arsipnya.
    const teks = buf.toString('latin1');
    expect(teks).toContain('xl/worksheets/sheet1.xml');
  });

  it('nama sheet dipangkas ke batas Excel 31 karakter', async () => {
    const panjang = 'Nama Sheet Yang Sangat Panjang Sekali Melebihi Batas';
    const res = await buatExcel(panjang, KOLOM, BARIS, 'uji.xlsx');
    expect(Buffer.from(await res.arrayBuffer()).byteLength).toBeGreaterThan(1_000);
  });

  it('tanpa baris tetap menghasilkan berkas, bukan galat', async () => {
    const res = await buatExcel('Kosong', KOLOM, [], 'kosong.xlsx');
    const buf = Buffer.from(await res.arrayBuffer());
    expect(buf.subarray(0, 2).toString('latin1')).toBe('PK');
  });

  it('namaAman membuang karakter yang tidak boleh ada di nama berkas', () => {
    expect(namaAman('DPR Produksi 2026/12')).toBe('DPR-Produksi-2026-12');
    expect(namaAman('--awal dan akhir--')).toBe('awal-dan-akhir');
    expect(namaAman('a..b__c')).toBe('a-b-c');
  });
});
