import 'server-only';
/**
 * Tool domain Analysis. Memakai `analisis()` yang sama dengan halaman
 * `/analysis`, termasuk urutan hitung per departemen — lihat catatan di
 * `sumber/proto.ts` tentang mengapa itu tidak boleh dioptimalkan.
 */
import type { ToolResult } from '../amplop';
import { okAtauKosong, sebagian } from '../amplop';
import { SUMBER } from '../config';
import { metrik } from '../katalog-metrik';
import { performaDepartemen, problemBerulang } from '../sumber/proto';
import { amplop, type KonteksAlat } from './dasar';
import { modeAnalysis } from './tautan';

/** Halaman Analysis hanya punya dua jendela; periode lain tidak bisa dibuka di sana. */
const PERINGATAN_JENDELA =
  'Halaman Analysis hanya menampilkan 7 hari terakhir atau bulan berjalan, jadi rentang ini tidak bisa dibuka di sana untuk dibandingkan.';

export interface DataBerulang {
  alat: 'problem_berulang';
  by: 'equipment' | 'category';
  minCount: number;
  total: number;
  nBerulang: number;
  items: { kunci: string; nama: string; n: number }[];
  mode: 'mingguan' | 'bulanan' | null;
}

export function alatBerulang(k: KonteksAlat): ToolResult<DataBerulang> {
  const f = k.niat.filter;
  const by = f.by === 'category' ? 'category' : 'equipment';
  const h = problemBerulang(k.user, { periode: k.periode, by, department: f.dept ?? undefined });
  const mode = modeAnalysis(k.periode);
  const a = amplop(k, SUMBER.analysis, { by, minCount: h.minCount, departemen: f.dept ?? 'semua', arsip: 'semua' });
  const data: DataBerulang = { alat: 'problem_berulang', ...h, mode };
  const t = { metric: metrik('analysis_repeat') };
  const hasil = okAtauKosong(a, data, h.items.length > 0, t);
  return mode === null && hasil.status === 'ok' ? sebagian(a, data, PERINGATAN_JENDELA, t) : hasil;
}

export interface DataPerforma {
  alat: 'performa_departemen';
  total: number;
  selesai: number;
  completionRate: number;
  rataJam: number | null;
  perDept: { departmentId: string; departmentName: string; n: number; selesai: number; rate: number; rataJam: number | null }[];
  mode: 'mingguan' | 'bulanan' | null;
}

export function alatPerforma(k: KonteksAlat): ToolResult<DataPerforma> {
  const f = k.niat.filter;
  const h = performaDepartemen(k.user, { periode: k.periode, department: f.dept ?? undefined });
  const mode = modeAnalysis(k.periode);
  const a = amplop(k, SUMBER.analysis, { departemen: f.dept ?? 'semua', arsip: 'semua' });
  const data: DataPerforma = {
    alat: 'performa_departemen',
    total: h.ringkas.total,
    selesai: h.perDept.reduce((n, x) => n + x.selesai, 0),
    completionRate: h.ringkas.completionRate,
    rataJam: h.ringkas.rataSelesai,
    perDept: h.perDept,
    mode,
  };
  const t = {
    metric: metrik('analysis_completion_rate', {
      numerator: data.selesai,
      denominator: data.total,
      denominator_label: 'laporan pada periode ini',
    }),
  };
  const hasil = okAtauKosong(a, data, data.total > 0, t);
  return mode === null && hasil.status === 'ok' ? sebagian(a, data, PERINGATAN_JENDELA, t) : hasil;
}
