import 'server-only';
import ExcelJS from 'exceljs';

export interface Kolom<T> {
  judul: string;
  lebar?: number;
  nilai: (x: T) => string | number | null | undefined;
}

/** Nilai ditulis sebagai teks/angka biasa, tidak pernah sebagai rumus. */
export async function buatExcel<T>(sheet: string, kolom: Kolom<T>[], baris: T[], namaFile: string): Promise<Response> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'DPR-MPR (prototipe)';
  const ws = wb.addWorksheet(sheet.slice(0, 31), { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = kolom.map((k) => ({ header: k.judul, width: k.lebar ?? 16 }));
  ws.getRow(1).font = { bold: true };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: kolom.length } };
  for (const b of baris) ws.addRow(kolom.map((k) => k.nilai(b) ?? ''));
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
