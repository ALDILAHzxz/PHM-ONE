/**
 * Tautan ke halaman modul. Dibentuk dari parameter yang memang dibaca halaman
 * itu (`src/lib/report/query.ts`), supaya "Lihat semua" benar-benar membuka
 * daftar yang sama dengan angka yang baru saja disebut — bukan daftar lain yang
 * kebetulan mirip.
 *
 * Fungsi murni; semua hasilnya path internal.
 */
import { tambahHari, ym, ymd } from '../../format';
import { awalBulan } from '../../report/query';
import type { Periode } from '../amplop';

const q = (sp: Record<string, string | null | undefined>): string => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
};

const rentang = (p: Periode) => ({ periode: 'rentang', dari: p.from, sampai: p.to });

export interface FilterTautanDpr {
  status?: readonly string[];
  priority?: readonly string[];
  overdue?: boolean;
  dept?: string;
  kategori?: string;
  jenis?: string;
  pic?: string;
}

export function urlDpr(p: Periode, f: FilterTautanDpr = {}): string {
  const status = [...(f.status ?? []), ...(f.overdue ? ['OVERDUE'] : [])];
  return `/reports${q({
    ...rentang(p),
    status: status.length ? status.join(',') : null,
    priority: f.priority?.length ? f.priority.join(',') : null,
    dept: f.dept ?? null,
    kategori: f.kategori ?? null,
    jenis: f.jenis ?? null,
    pic: f.pic ?? null,
  })}`;
}

export const urlJarwo = (p: Periode, f: { dept?: string; priority?: readonly string[] } = {}): string =>
  `/jarwo${q({ ...rentang(p), dept: f.dept ?? null, priority: f.priority?.length ? f.priority.join(',') : null })}`;

export const urlPo = (p: Periode, f: { status?: readonly string[]; q?: string } = {}): string =>
  `/purchasing/po${q({ ...rentang(p), status: f.status?.length ? f.status.join(',') : null, q: f.q ?? null })}`;

export const urlMpr = (bulan: string, dept?: string): string => `/mpr${q({ bulan, dept: dept ?? null })}`;

/**
 * Halaman Analysis hanya mengenal dua jendela: 7 hari terakhir dan bulan
 * berjalan sampai hari ini. Periode lain tidak bisa dibuka di sana, dan itu
 * harus dikatakan apa adanya alih-alih menautkan ke angka yang berbeda.
 */
export function modeAnalysis(p: Periode, hariIni = ymd(new Date())): 'mingguan' | 'bulanan' | null {
  if (p.to !== hariIni) return null;
  if (p.from === tambahHari(hariIni, -6)) return 'mingguan';
  if (p.from === awalBulan(ym(hariIni))) return 'bulanan';
  return null;
}

export const urlAnalysis = (mode: 'mingguan' | 'bulanan', dept?: string): string =>
  `/analysis${q({ mode: mode === 'bulanan' ? 'bulanan' : null, dept: dept ?? null })}`;
