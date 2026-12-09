import 'server-only';
import ExcelJS from 'exceljs';
import { TZ_OFFSET_MS } from '../format';

export type NilaiSel = string | number | null | undefined;

export interface Kolom<T> {
  judul: string;
  lebar?: number;
  nilai: (x: T) => NilaiSel;
  /**
   * Kolom tanggal ditulis sebagai sel tanggal Excel, bukan teks, supaya bisa
   * diurutkan dan difilter di Excel. `nilai` tetap mengembalikan string
   * `YYYY-MM-DD` (atau ISO untuk `waktu`); konversinya terjadi di sini.
   */
  format?: 'tanggal' | 'waktu';
}

/** Hari ke-0 penomoran Excel. Bukan 31 Des 1899: Excel menganggap 1900 kabisat. */
const EPOCH_EXCEL = Date.UTC(1899, 11, 30);
const HARI_MS = 86_400_000;
const FORMAT_SEL = { tanggal: 'dd/mm/yyyy', waktu: 'dd/mm/yyyy hh:mm' } as const;

/**
 * Nomor seri Excel untuk sebuah tanggal/instan, dibaca dalam WIB.
 *
 * Ditulis sebagai angka + `numFmt`, bukan lewat objek `Date`, karena sel
 * tanggal xlsx memang berisi angka tanpa zona waktu: menyerahkan konversinya
 * ke pustaka berarti hasilnya ikut bergeser bersama zona waktu mesin yang
 * menjalankan ekspor. Angka yang dihitung sendiri selalu sama di mana pun.
 */
export function seriExcel(v: string | null | undefined): number | null {
  if (!v) return null;
  const hari = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  // Tanggal tanpa jam: tengah hari WIB, sama seperti `keDate` di format.ts,
  // agar tidak pernah tergeser ke hari sebelumnya.
  const ms = hari
    ? Date.UTC(+hari[1], +hari[2] - 1, +hari[3], 12)
    : new Date(v).getTime() + TZ_OFFSET_MS;
  if (Number.isNaN(ms)) return null;
  return (ms - EPOCH_EXCEL) / HARI_MS;
}

/** Nilai ditulis sebagai teks/angka biasa, tidak pernah sebagai rumus. */
export async function buatExcel<T>(sheet: string, kolom: Kolom<T>[], baris: T[], namaFile: string): Promise<Response> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'PHM-ONE (prototipe)';
  const ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = kolom.map((k) => ({
    header: k.judul,
    width: k.lebar ?? 16,
    ...(k.format ? { style: { numFmt: FORMAT_SEL[k.format] } } : {}),
  }));
  ws.getRow(1).font = { bold: true };
  ws.getRow(1).alignment = { vertical: 'middle', wrapText: true };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: kolom.length } };
  for (const b of baris) {
    ws.addRow(
      kolom.map((k) => {
        const v = k.nilai(b);
        if (!k.format) return v ?? '';
        return seriExcel(typeof v === 'string' ? v : null) ?? '';
      }),
    );
  }
  const buf = await wb.xlsx.writeBuffer();
  return new Response(buf as ArrayBuffer, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${namaFile}"`,
      'Cache-Control': 'no-store',
    },
  });
}

/**
 * Nama berkas yang aman. Tanda hubung berulang dirapatkan dan ujungnya dibuang
 * seluruhnya: pola lama hanya membuang satu tanda hubung di tiap ujung, sehingga
 * masukan dengan tanda hubung berurutan masih menghasilkan nama seperti
 * `-DPR-.xlsx`. Nama departemen yang nyata hasilnya tidak berubah.
 */
export const namaAman = (s: string) =>
  s
    .replace(/[^A-Za-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');

/** Semua ekspor memakai awalan yang sama supaya mudah dikenali di folder unduhan. */
export const namaBerkas = (...bagian: string[]) => `PHM-ONE_${bagian.filter(Boolean).map(namaAman).join('_')}.xlsx`;
