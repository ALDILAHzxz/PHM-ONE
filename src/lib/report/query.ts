/**
 * State daftar ⇄ query URL (NAV-01). Satu pembaca untuk semua halaman sehingga
 * tautan "Kembali" selalu menghasilkan daftar yang sama.
 */
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, PRIORITIES, STATUSES } from '../constants';
import { fmtBulan, fmtTanggal, fmtTanggalPendek, tambahBulan, tambahHari } from '../format';
import type { JenisLaporan, Priority, ReportStatus } from '../types';

export type SP = Record<string, string | string[] | undefined>;

export const sp1 = (sp: SP, kunci: string): string => {
  const v = sp[kunci];
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
};
export const spBanyak = (sp: SP, kunci: string): string[] => sp1(sp, kunci).split(',').map((x) => x.trim()).filter(Boolean);

export const PRESET_PERIODE = [
  { value: 'hari-ini', label: 'Hari ini' },
  { value: '7-hari', label: '7 hari' },
  { value: 'bulan-ini', label: 'Bulan ini' },
  { value: 'bulan-lalu', label: 'Bulan lalu' },
] as const;

export interface Rentang {
  dari: string | null;
  sampai: string | null;
  label: string | null;
}

const RE_TGL = /^\d{4}-\d{2}-\d{2}$/;
const RE_BLN = /^\d{4}-(0[1-9]|1[0-2])$/;

export const awalBulan = (bulan: string) => `${bulan}-01`;
export const akhirBulan = (bulan: string) => tambahHari(awalBulan(tambahBulan(bulan, 1)), -1);

export type JenisPeriode = 'semua' | 'hari-ini' | '7-hari' | 'bulan-ini' | 'bulan-lalu' | 'bulan' | 'rentang';

export interface RentangPeriode extends Rentang {
  jenis: JenisPeriode;
  /** Judul kartu tren Dashboard untuk periode ini (revisi tahap 2, 3). */
  judulTren: string;
}

/**
 * Validasi "Pilih rentang" (revisi tahap 2, 10) — dipakai kontrol periode di
 * klien DAN `rentangPeriode` di server. Dari = Sampai sah; tidak ada tukar otomatis.
 */
export const PESAN_RENTANG_TERBALIK = 'Tanggal awal harus sebelum tanggal akhir';
export function galatRentang(dari: string | null | undefined, sampai: string | null | undefined): string | null {
  return dari && sampai && dari > sampai ? PESAN_RENTANG_TERBALIK : null;
}

/** "1 Des – 10 Des 2026"; tahun ditulis sekali bila keduanya di tahun yang sama. */
function judulRentang(dari: string | null, sampai: string | null): string {
  if (dari && sampai) return dari.slice(0, 4) === sampai.slice(0, 4) ? `${fmtTanggalPendek(dari)} – ${fmtTanggal(sampai)}` : `${fmtTanggal(dari)} – ${fmtTanggal(sampai)}`;
  if (dari) return `${fmtTanggal(dari)} – sekarang`;
  return `sampai ${fmtTanggal(sampai!)}`;
}

/**
 * Satu-satunya penerjemah periode (revisi tahap 2, 3): filter daftar, deret
 * grafik tren, dan judul tren semuanya membaca hasil fungsi ini, jadi ketiganya
 * tidak mungkin berbeda rentang.
 *
 * `periode.p` adalah nilai `?periode=` (`hari-ini`, `7-hari`, `bulan-ini`,
 * `bulan-lalu`, `rentang`, atau `YYYY-MM`); `now` tanggal kalender WIB hari ini.
 */
export function rentangPeriode(periode: { p: string; dari?: string; sampai?: string }, now: string): RentangPeriode {
  const bulan = now.slice(0, 7);
  switch (periode.p) {
    case 'hari-ini':
      return { jenis: 'hari-ini', dari: now, sampai: now, label: 'Hari ini', judulTren: 'Tren hari ini' };
    case '7-hari':
      return { jenis: '7-hari', dari: tambahHari(now, -6), sampai: now, label: '7 hari', judulTren: 'Tren 7 hari' };
    case 'bulan-ini':
      return { jenis: 'bulan-ini', dari: awalBulan(bulan), sampai: akhirBulan(bulan), label: 'Bulan ini', judulTren: `Tren ${fmtBulan(bulan)}` };
    case 'bulan-lalu': {
      const l = tambahBulan(bulan, -1);
      return { jenis: 'bulan-lalu', dari: awalBulan(l), sampai: akhirBulan(l), label: 'Bulan lalu', judulTren: `Tren ${fmtBulan(l)}` };
    }
    case 'rentang': {
      const dari = periode.dari && RE_TGL.test(periode.dari) ? periode.dari : null;
      const sampai = periode.sampai && RE_TGL.test(periode.sampai) ? periode.sampai : null;
      // Rentang terbalik tidak pernah diterapkan, juga bila URL-nya diketik langsung.
      if ((!dari && !sampai) || galatRentang(dari, sampai)) break;
      return {
        jenis: 'rentang', dari, sampai,
        label: `${dari ? fmtTanggal(dari) : 'Awal'} – ${sampai ? fmtTanggal(sampai) : 'sekarang'}`,
        judulTren: `Tren ${judulRentang(dari, sampai)}`,
      };
    }
  }
  if (RE_BLN.test(periode.p))
    return { jenis: 'bulan', dari: awalBulan(periode.p), sampai: akhirBulan(periode.p), label: fmtBulan(periode.p), judulTren: `Tren ${fmtBulan(periode.p)}` };
  return { jenis: 'semua', dari: null, sampai: null, label: null, judulTren: 'Tren 30 hari' };
}

export function bacaRentang(sp: SP, hariIni: string): RentangPeriode {
  return rentangPeriode({ p: sp1(sp, 'periode'), dari: sp1(sp, 'dari'), sampai: sp1(sp, 'sampai') }, hariIni);
}

export function bacaPeriode(sp: SP, hariIni: string): Rentang {
  const { dari, sampai, label } = bacaRentang(sp, hariIni);
  return { dari, sampai, label };
}

export const URUTAN = [
  { value: 'terbaru', label: 'Terbaru' },
  { value: 'tertua', label: 'Tertua' },
  { value: 'target', label: 'Target terdekat' },
  { value: 'aging', label: 'Aging terlama' },
  { value: 'priority', label: 'Priority' },
] as const;
export type Urutan = (typeof URUTAN)[number]['value'];

export interface FilterLaporan {
  q: string;
  /** Departemen pelapor. Hanya berlaku untuk role lintas departemen. */
  dept: string;
  status: ReportStatus[];
  overdue: boolean;
  priority: Priority[];
  kategori: string[];
  jenis: JenisLaporan | '';
  pic: string;
  dari: string | null;
  sampai: string | null;
  /** 'semua' hanya dipakai agregat MPR/Analysis, tidak bisa diminta lewat URL. */
  arsip: boolean | 'semua';
  urut: Urutan;
}

export function bacaFilter(sp: SP, hariIni: string): FilterLaporan {
  const st = spBanyak(sp, 'status').map((s) => s.toUpperCase());
  const jenis = sp1(sp, 'jenis').toUpperCase();
  const urut = sp1(sp, 'urut') as Urutan;
  const { dari, sampai } = bacaPeriode(sp, hariIni);
  return {
    q: sp1(sp, 'q').slice(0, 100),
    dept: sp1(sp, 'dept'),
    status: STATUSES.filter((s) => st.includes(s)),
    overdue: st.includes('OVERDUE'),
    priority: PRIORITIES.filter((p) => spBanyak(sp, 'priority').map((x) => x.toUpperCase()).includes(p)),
    kategori: spBanyak(sp, 'kategori'),
    jenis: jenis === 'MASALAH' || jenis === 'IMPROVEMENT' ? jenis : '',
    pic: sp1(sp, 'pic'),
    dari,
    sampai,
    arsip: sp1(sp, 'arsip') === '1' || sp1(sp, 'archived') === 'true',
    urut: URUTAN.some((u) => u.value === urut) ? urut : 'terbaru',
  };
}

export function bacaHalaman(sp: SP, kunci = 'page'): { page: number; pageSize: number } {
  const n = Number.parseInt(sp1(sp, kunci), 10);
  const s = Number.parseInt(sp1(sp, 'size'), 10);
  return {
    page: Number.isFinite(n) && n > 0 ? n : 1,
    pageSize: (PAGE_SIZES as readonly number[]).includes(s) ? s : DEFAULT_PAGE_SIZE,
  };
}

/** Susun ulang query string dari searchParams server, dengan beberapa perubahan. */
export function susunQuery(sp: SP, ubah: Record<string, string | null> = {}): string {
  const p = new URLSearchParams();
  for (const k of Object.keys(sp)) {
    const v = sp1(sp, k);
    if (v && !(k in ubah)) p.set(k, v);
  }
  for (const [k, v] of Object.entries(ubah)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}
