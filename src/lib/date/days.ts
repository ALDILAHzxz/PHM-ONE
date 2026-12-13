/**
 * Hitungan hari bersama (revisi tahap 2, aturan keras 6).
 *
 * Semua "berapa hari" di aplikasi ini adalah hari KALENDER di zona WIB
 * (Asia/Jakarta), bukan selisih 24 jam. Laporan yang dibuat pukul 23.50
 * sudah "kemarin" pada pukul 00.10 keesokan harinya, walau baru 20 menit.
 *
 * Berkas ini sengaja tidak mengimpor apa pun, supaya bisa dipakai oleh
 * `lib/format.ts` (yang meneruskan `selisihHari` ke sini) tanpa impor melingkar.
 */

type Masukan = string | number | Date;

/** WIB tetap UTC+7 tanpa musim panas, jadi offset konstan aman. */
const OFFSET_WIB_MS = 7 * 3600_000;
const SEHARI_MS = 86_400_000;
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

/** Tanggal kalender WIB (`YYYY-MM-DD`). String `YYYY-MM-DD` dianggap sudah tanggal WIB. */
export function tanggalWib(v: Masukan): string {
  if (typeof v === 'string' && POLA_TANGGAL.test(v)) return v;
  return new Date(new Date(v).getTime() + OFFSET_WIB_MS).toISOString().slice(0, 10);
}

/** Selisih hari kalender WIB dari `a` ke `b` (b − a). Negatif bila `b` lebih awal. */
export function calendarDaysBetween(a: Masukan, b: Masukan): number {
  return Math.round((Date.parse(`${tanggalWib(b)}T00:00:00Z`) - Date.parse(`${tanggalWib(a)}T00:00:00Z`)) / SEHARI_MS);
}

/**
 * Label "kapan laporan disubmit" untuk kartu laporan (revisi tahap 2, 1a).
 * Dihitung dari tanggal laporan DIBUAT (`createdAt`), bukan waktu kejadian,
 * dan tetap tampil untuk laporan COMPLETED/CANCELLED.
 *
 * `createdAt` di masa depan (jam perangkat terlambat) dibaca "hari ini".
 */
export function submittedLabel(createdAt: Masukan, now: Masukan): string {
  const n = calendarDaysBetween(createdAt, now);
  if (n <= 0) return 'Disubmit hari ini';
  if (n === 1) return 'Disubmit kemarin';
  return `Disubmit ${n} hari yang lalu`;
}
