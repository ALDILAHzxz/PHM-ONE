import 'server-only';
/**
 * Tool domain MPR. "Tervalidasi" di sini sama ketatnya dengan di halaman MPR:
 * COMPLETED + ada validator + validatornya bukan orang yang terlibat langsung.
 * Lihat `katalog-metrik.ts` → `mpr_tervalidasi`.
 */
import { namaDepartemen } from '../../data/repositories/master';
import type { Kpi } from '../../mpr';
import { okAtauKosong, type ToolResult } from '../amplop';
import { CATATAN_PERINGKAT, SUMBER } from '../config';
import { metrik } from '../katalog-metrik';
import { bulanDari } from '../periode';
import { laporanBulanan, peringkatTerbaik } from '../sumber/proto';
import { amplop, type KonteksAlat } from './dasar';

export interface DataMpr {
  alat: 'laporan_bulanan_mpr';
  bulan: string;
  kini: Kpi;
  lalu: Kpi;
  perDept: { departmentId: string; departmentName: string; masuk: number; selesai: number; rasio: number; medianJam: number | null }[];
}

export function alatMpr(k: KonteksAlat): ToolResult<DataMpr> {
  const bulan = bulanDari(k.periode);
  const dept = k.niat.filter.dept ?? undefined;
  const h = laporanBulanan(k.user, bulan, dept);
  const a = amplop(k, SUMBER.mpr, { bulan, departemen: dept ?? 'semua' });
  const data: DataMpr = {
    alat: 'laporan_bulanan_mpr',
    bulan,
    kini: h.kini,
    lalu: h.lalu,
    perDept: h.perDept.map((d) => ({
      departmentId: d.departmentId,
      departmentName: namaDepartemen(d.departmentId),
      masuk: d.masuk,
      selesai: d.selesai,
      rasio: d.rasio,
      medianJam: d.medianJam,
    })),
  };
  return okAtauKosong(a, data, h.kini.masuk > 0 || h.kini.selesai > 0, {
    metric: metrik('mpr_tervalidasi', {
      numerator: h.kini.selesai,
      denominator: h.kini.masuk,
      denominator_label: 'problem masuk bulan itu',
    }),
  });
}

export interface DataPeringkat {
  alat: 'peringkat_mpr';
  bulan: string;
  minimum: number;
  kriteria: string;
  items: { nama: string; departmentName: string | null; n: number; medianJam: number | null; apresiasi: number }[];
  catatan: string;
}

export function alatPeringkat(k: KonteksAlat): ToolResult<DataPeringkat> {
  const bulan = bulanDari(k.periode);
  const dept = k.niat.filter.dept ?? undefined;
  const h = peringkatTerbaik(k.user, bulan, 10, dept);
  const kriteria = k.niat.filter.kriteria ?? 'mpr_validated';
  const a = amplop(k, SUMBER.mpr, { bulan, minimum: h.minimum, kriteria, departemen: dept ?? 'semua' });
  const items = h.items.map((x) => ({
    nama: x.nama,
    departmentName: x.departmentName,
    n: x.n,
    medianJam: x.medianJam,
    apresiasi: x.apresiasi,
  }));
  const data: DataPeringkat = { alat: 'peringkat_mpr', bulan, minimum: h.minimum, kriteria, items, catatan: CATATAN_PERINGKAT };
  return okAtauKosong(a, data, items.length > 0, { metric: metrik('mpr_kelayakan_peringkat') });
}
