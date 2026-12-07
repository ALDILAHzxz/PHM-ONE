/**
 * Potongan kalimat dan uraian grafik. Fungsi murni, tanpa data.
 *
 * Satu keputusan yang perlu disebut: **tidak ada ambang "aman/waspada/kritis"
 * yang dikarang di sini.** Warna hanya dipakai untuk hal yang objektif —
 * overdue berarti benar-benar melewati target, COMPLETED berarti selesai.
 * Untuk completion rate dan median, Proto belum punya target yang dikonfirmasi
 * PHM, dan CLAUDE.md §8 melarang mengarangnya. Angkanya tampil netral.
 */
import { fmtAngka, fmtDesimal, fmtPersen, fmtTanggalPendek } from '../../format';
import type { Nada } from '../jawaban';

/** Gabung menjadi "a, b, dan c". */
export function gabung(bagian: string[]): string {
  const isi = bagian.filter(Boolean);
  if (isi.length === 0) return '';
  if (isi.length === 1) return isi[0];
  return `${isi.slice(0, -1).join(', ')} dan ${isi[isi.length - 1]}`;
}

export const satuanAngka = (n: number, satuan: string): string => `${fmtAngka(n)} ${satuan}`;

/**
 * Uraian aksesibel satu grafik tren: jumlah titik, rentang, tertinggi,
 * terendah, rata-rata dan arahnya. Dipakai `aria-describedby` pada SVG dan juga
 * tampil sebagai teks, karena grafik tanpa uraian tidak terbaca pembaca layar.
 */
export function uraianTren(titik: readonly { tanggal: string; n: number }[], satuan: string): string {
  if (titik.length === 0) return 'Tidak ada titik data pada periode ini.';
  if (titik.length === 1) return `Satu titik, ${fmtTanggalPendek(titik[0].tanggal)}: ${satuanAngka(titik[0].n, satuan)}.`;
  const nilai = titik.map((t) => t.n);
  const maks = titik[nilai.indexOf(Math.max(...nilai))];
  const min = titik[nilai.indexOf(Math.min(...nilai))];
  const rata = nilai.reduce((a, b) => a + b, 0) / nilai.length;
  const awal = nilai.slice(0, Math.ceil(nilai.length / 2)).reduce((a, b) => a + b, 0);
  const akhir = nilai.slice(Math.floor(nilai.length / 2)).reduce((a, b) => a + b, 0);
  const arah = akhir > awal ? 'naik' : akhir < awal ? 'turun' : 'datar';
  return (
    `${titik.length} titik dari ${fmtTanggalPendek(titik[0].tanggal)} sampai ${fmtTanggalPendek(titik[titik.length - 1].tanggal)}; ` +
    `tertinggi ${satuanAngka(maks.n, satuan)} (${fmtTanggalPendek(maks.tanggal)}), ` +
    `terendah ${satuanAngka(min.n, satuan)} (${fmtTanggalPendek(min.tanggal)}), ` +
    `rata-rata ${fmtDesimal(rata)} ${satuan}; tren ${arah}.`
  );
}

/** Uraian batang peringkat/pareto: tiga teratas dan kontribusinya. */
export function uraianBatang(data: readonly { label: string; n: number }[], satuan: string): string {
  if (data.length === 0) return 'Tidak ada kategori dengan data pada periode ini.';
  const total = data.reduce((n, d) => n + d.n, 0);
  const tiga = data.slice(0, 3);
  const bagian = tiga.map((d) => `${d.label} ${satuanAngka(d.n, satuan)}${total ? ` (${fmtPersen((d.n / total) * 100)})` : ''}`);
  const kumulatif = total ? (tiga.reduce((n, d) => n + d.n, 0) / total) * 100 : 0;
  return `${data.length} kategori, total ${satuanAngka(total, satuan)}. Teratas: ${gabung(bagian)}. Tiga teratas menyumbang ${fmtPersen(kumulatif)}.`;
}

/** Nada untuk angka yang artinya objektif: ada overdue berarti ada yang lewat target. */
export const nadaOverdue = (n: number): Nada => (n > 0 ? 'kritis' : 'aman');
export const nadaAdaIsi = (n: number): Nada => (n > 0 ? 'info' : 'netral');

/** "naik 3" / "turun 3" / "sama" dibanding pembanding. */
export function banding(kini: number, lalu: number, satuan: string): string {
  if (lalu === kini) return `sama dengan ${satuanAngka(lalu, satuan)} periode pembanding`;
  const arah = kini > lalu ? 'naik' : 'turun';
  return `${arah} dari ${satuanAngka(lalu, satuan)} periode pembanding`;
}
