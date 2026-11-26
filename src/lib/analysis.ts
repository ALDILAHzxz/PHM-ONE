/** Rumus Analysis (ANL-01). Fungsi murni. */
import { tambahHari, ymd } from './format';
import { selesai, tervalidasi } from './mpr';
import type { ProblemReport } from './types';

export interface Berulang {
  jenis: 'mesin' | 'deskripsi';
  kunci: string;
  n: number;
}

export interface HasilAnalysis {
  total: number;
  /** Rata-rata jam dari dibuat sampai divalidasi. */
  rataSelesai: number | null;
  /** Persentase laporan periode ini yang sudah tervalidasi. */
  completionRate: number;
  berulang: Berulang[];
  /** Jumlah laporan yang termasuk masalah berulang. */
  nBerulang: number;
  harian: { tanggal: string; total: number; corrective: number; preventive: number }[];
}

const normal = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

export function analisis(arr: ProblemReport[], dari: string, sampai: string): HasilAnalysis {
  const done = arr.filter(tervalidasi);
  const jam = done.map((r) => selesai(r)!);

  const hitung = (kunci: (r: ProblemReport) => string) => {
    const m = new Map<string, number>();
    for (const r of arr) m.set(kunci(r), (m.get(kunci(r)) ?? 0) + 1);
    return m;
  };
  const mesin = hitung((r) => r.machineId);
  const deskripsi = hitung((r) => normal(r.description));
  const berulang: Berulang[] = [
    ...[...mesin].map(([kunci, n]) => ({ jenis: 'mesin' as const, kunci, n })),
    ...[...deskripsi].map(([kunci, n]) => ({ jenis: 'deskripsi' as const, kunci, n })),
  ]
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n || a.kunci.localeCompare(b.kunci));

  const harian: HasilAnalysis['harian'] = [];
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) harian.push({ tanggal: t, total: 0, corrective: 0, preventive: 0 });
  const idx = new Map(harian.map((h) => [h.tanggal, h]));
  for (const r of arr) {
    const h = idx.get(ymd(r.reportedAt));
    if (!h) continue;
    h.total++;
    if (r.jenis === 'IMPROVEMENT') h.preventive++;
    else h.corrective++;
  }

  return {
    total: arr.length,
    rataSelesai: jam.length ? jam.reduce((a, b) => a + b, 0) / jam.length : null,
    completionRate: arr.length ? (done.length / arr.length) * 100 : 0,
    berulang,
    nBerulang: arr.filter((r) => (mesin.get(r.machineId) ?? 0) >= 2 || (deskripsi.get(normal(r.description)) ?? 0) >= 2).length,
    harian,
  };
}
