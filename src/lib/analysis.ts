/** Rumus Analysis (ANL-01, MPR-06). Fungsi murni. */
import { tambahHari, ymd } from './format';
import { selesai, tervalidasi } from './mpr';
import type { ProblemReport } from './types';

export interface Berulang {
  /**
   * `mesin-kategori`: masalah yang sama berulang di mesin yang sama.
   * `deskripsi`: kalimat laporan yang identik.
   */
  jenis: 'mesin-kategori' | 'deskripsi';
  /** Untuk `mesin-kategori`: "<machineId>|<categoryId>". */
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
  /**
   * Corrective dan Preventive dihitung dari kolom CAPA yang benar-benar diisi
   * (ALR-02), bukan dari jenis laporan. Menyamakan "Masalah" dengan corrective
   * dan "Improvement" dengan preventive membuat analisis efektivitas tindakan
   * tidak berarti: satu masalah bisa punya kedua tindakan sekaligus.
   */
  harian: { tanggal: string; total: number; corrective: number; preventive: number }[];
  /** Laporan selesai yang belum punya satu pun kolom CAPA terisi. */
  tanpaCapa: number;
  /** Akibat di lini yang tercatat pada periode ini (FRM-06). */
  ngQty: number;
  downtimeMin: number;
  liniBerhenti: number;
}

const normal = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * MPR-06: berulang dihitung per mesin DAN kategori. Dihitung per mesin saja,
 * empat masalah berbeda di CO2 Welding CW-01 terbaca sebagai satu masalah yang
 * berulang empat kali — kesimpulan yang salah untuk perawatan preventif.
 */
export const kunciBerulang = (r: ProblemReport) => `${r.machineId}|${r.categoryId ?? '-'}`;

/** Memecah kunci `mesin-kategori` kembali menjadi dua id. */
export function pecahKunciBerulang(kunci: string): { machineId: string; categoryId: string | null } {
  const [machineId, categoryId] = kunci.split('|');
  return { machineId, categoryId: categoryId && categoryId !== '-' ? categoryId : null };
}

export const adaCapa = (r: ProblemReport) => Boolean(r.correctiveAction?.trim() || r.preventiveAction?.trim());

export function analisis(arr: ProblemReport[], dari: string, sampai: string): HasilAnalysis {
  const done = arr.filter(tervalidasi);
  const jam = done.map((r) => selesai(r)!);

  const hitung = (kunci: (r: ProblemReport) => string) => {
    const m = new Map<string, number>();
    for (const r of arr) m.set(kunci(r), (m.get(kunci(r)) ?? 0) + 1);
    return m;
  };
  const mesinKategori = hitung(kunciBerulang);
  const deskripsi = hitung((r) => normal(r.description));
  const berulang: Berulang[] = [
    ...[...mesinKategori].map(([kunci, n]) => ({ jenis: 'mesin-kategori' as const, kunci, n })),
    ...[...deskripsi].map(([kunci, n]) => ({ jenis: 'deskripsi' as const, kunci, n })),
  ]
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n || a.kunci.localeCompare(b.kunci));

  const harian: HasilAnalysis['harian'] = [];
  for (let t = dari; t <= sampai; t = tambahHari(t, 1)) harian.push({ tanggal: t, total: 0, corrective: 0, preventive: 0 });
  const idx = new Map(harian.map((h) => [h.tanggal, h]));
  let ngQty = 0;
  let downtimeMin = 0;
  let liniBerhenti = 0;
  for (const r of arr) {
    ngQty += r.ngQty ?? 0;
    downtimeMin += r.downtimeMin ?? 0;
    if (r.lineStopped) liniBerhenti++;
    const h = idx.get(ymd(r.reportedAt));
    if (!h) continue;
    h.total++;
    if (r.correctiveAction?.trim()) h.corrective++;
    if (r.preventiveAction?.trim()) h.preventive++;
  }

  return {
    total: arr.length,
    rataSelesai: jam.length ? jam.reduce((a, b) => a + b, 0) / jam.length : null,
    completionRate: arr.length ? (done.length / arr.length) * 100 : 0,
    berulang,
    nBerulang: arr.filter((r) => (mesinKategori.get(kunciBerulang(r)) ?? 0) >= 2 || (deskripsi.get(normal(r.description)) ?? 0) >= 2).length,
    harian,
    tanpaCapa: done.filter((r) => !adaCapa(r)).length,
    ngQty,
    downtimeMin,
    liniBerhenti,
  };
}
