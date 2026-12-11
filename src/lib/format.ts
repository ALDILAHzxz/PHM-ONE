/** Semua tanggal/angka tampil lewat berkas ini: id-ID, Asia/Jakarta (NFR-06). */

export const TZ = 'Asia/Jakarta';
/** WIB tetap UTC+7 tanpa musim panas, sehingga offset konstan aman dipakai. */
export const TZ_OFFSET_MS = 7 * 3600_000;

type Masukan = string | number | Date;

const tgl = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: TZ });
const tglPendek = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', timeZone: TZ });
const tglPanjang = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
const jam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
const bln = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: TZ });
const blnPendek = new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric', timeZone: TZ });
const angka = new Intl.NumberFormat('id-ID');
const desimal = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** `YYYY-MM-DD` dibaca sebagai tengah hari WIB agar tidak bergeser hari. */
function keDate(v: Masukan): Date {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return new Date(`${v}T12:00:00+07:00`);
  return new Date(v);
}

export const fmtTanggal = (v: Masukan) => tgl.format(keDate(v));
export const fmtTanggalPendek = (v: Masukan) => tglPendek.format(keDate(v));
export const fmtTanggalPanjang = (v: Masukan) => tglPanjang.format(keDate(v));
export const fmtJam = (v: Masukan) => jam.format(keDate(v));
export const fmtWaktu = (v: Masukan) => `${fmtTanggal(v)}, ${fmtJam(v)}`;
export const fmtAngka = (n: number) => angka.format(n);
export const fmtDesimal = (n: number) => desimal.format(n);
export const fmtPersen = (n: number) => `${desimal.format(n)}%`;
/** `2026-11` → `November 2026` */
export const fmtBulan = (ym: string) => bln.format(keDate(`${ym}-15`));
export const fmtBulanPendek = (ym: string) => blnPendek.format(keDate(`${ym}-15`));

/** Tanggal kalender WIB (`YYYY-MM-DD`) dari sebuah instan. */
export function ymd(v: Masukan): string {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return new Date(new Date(v).getTime() + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

export const ym = (v: Masukan) => ymd(v).slice(0, 7);

/** Jam WIB `HH:mm` untuk input type=time. */
export function hm(v: Masukan): string {
  return new Date(new Date(v).getTime() + TZ_OFFSET_MS).toISOString().slice(11, 16);
}

export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function tambahBulan(bulan: string, n: number): string {
  const [y, m] = bulan.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
}

/** Selisih hari kalender WIB (b − a). */
export function selisihHari(a: Masukan, b: Masukan): number {
  return Math.round((Date.parse(`${ymd(b)}T00:00:00Z`) - Date.parse(`${ymd(a)}T00:00:00Z`)) / 86_400_000);
}

/** Gabungkan tanggal + jam WIB menjadi ISO UTC. */
export function isoWib(tanggal: string, jamMenit: string): string {
  return new Date(`${tanggal}T${jamMenit}:00+07:00`).toISOString();
}

/** Durasi jam → "3,5 jam" / "2,1 hari". */
export function fmtDurasi(jamTotal: number | null): string {
  if (jamTotal === null || Number.isNaN(jamTotal)) return '–';
  if (jamTotal < 1) return `${Math.max(1, Math.round(jamTotal * 60))} menit`;
  if (jamTotal < 48) return `${fmtDesimal(jamTotal)} jam`;
  return `${fmtDesimal(jamTotal / 24)} hari`;
}

export function fmtUkuran(byte: number): string {
  if (byte < 1024 * 1024) return `${fmtAngka(Math.max(1, Math.round(byte / 1024)))} KB`;
  return `${fmtDesimal(byte / 1024 / 1024)} MB`;
}

export function inisial(nama: string): string {
  return nama
    .replace(/^(Ir\.|Drs\.|Dr\.)\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((k) => k[0]?.toUpperCase() ?? '')
    .join('');
}

export function slug(teks: string): string {
  return teks
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Nama untuk sapaan: kata pertama yang bukan gelar. "Ir. Hartono Putra" →
 * "Hartono", bukan "Ir." (sapaan Bheesa dulu berbunyi "Halo Ir..").
 */
export function namaSapaan(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  return kata.find((k) => !k.endsWith('.')) ?? kata[0] ?? nama;
}
