import 'server-only';
import { STATUS_TUGAS_AKTIF, STATUSES } from '../../constants';
import { tambahHari, ym, ymd } from '../../format';
import type { FilterLaporan, RentangPeriode } from '../../report/query';
import { isOverdue } from '../../report/status';
import type { ProblemReport, ReportStatus, SessionUser } from '../../types';
import { db } from '../store';
import { ditugaskanKe, hariIni, keBaris, saring, type BarisLaporan } from './reports';

export interface StatDashboard {
  total: number;
  status: Record<ReportStatus, number>;
  overdue: number;
  hariIni: number;
  bulanIni: number;
  perDept: { id: string; name: string; n: number }[];
  perKategori: { id: string; name: string; n: number }[];
  tren: { tanggal: string; n: number }[];
  perhatian: BarisLaporan[];
}

const PRIOR = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as const;
export const belumSelesai = (r: Pick<ProblemReport, 'status'>) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED';

function hitung(arr: ProblemReport[], kunci: (r: ProblemReport) => string | null, nama: { id: string; name: string }[]) {
  const m = new Map<string, number>();
  for (const r of arr) {
    const k = kunci(r);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m].map(([id, n]) => ({ id, name: nama.find((x) => x.id === id)?.name ?? id, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}

/**
 * Hari-hari pada sumbu tren (revisi tahap 2, 3). Tanpa periode: 30 hari
 * terakhir (perilaku lama). Dengan periode: setiap hari dalam rentang, sampai
 * paling lambat hari ini — hari yang belum terjadi tidak digambar sebagai 0.
 * Rentang tanpa awal mulai dari laporan terawal yang lolos filter.
 */
export function hariTren(rentang: RentangPeriode | undefined, today: string, tanggalData: Iterable<string>): string[] {
  if (!rentang || rentang.jenis === 'semua') return Array.from({ length: 30 }, (_, i) => tambahHari(today, i - 29));
  let awal = rentang.dari;
  if (!awal) for (const t of tanggalData) if (!awal || t < awal) awal = t;
  awal ??= today;
  const akhir = rentang.sampai && rentang.sampai < today ? rentang.sampai : today;
  const hari: string[] = [];
  for (let t = awal; t <= akhir; t = tambahHari(t, 1)) hari.push(t);
  return hari.length ? hari : [awal];
}

export function statDashboard(user: SessionUser, f: FilterLaporan, rentang?: RentangPeriode): StatDashboard {
  const today = hariIni();
  const arr = saring(user, f);
  const status = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<ReportStatus, number>;
  const perHari = new Map<string, number>();
  let overdue = 0;
  let nHari = 0;
  let nBulan = 0;
  for (const r of arr) {
    status[r.status]++;
    if (isOverdue(r, today)) overdue++;
    const t = ymd(r.reportedAt);
    perHari.set(t, (perHari.get(t) ?? 0) + 1);
    if (t === today) nHari++;
    if (t.startsWith(ym(today))) nBulan++;
  }
  const d = db();
  return {
    total: arr.length,
    status,
    overdue,
    hariIni: nHari,
    bulanIni: nBulan,
    perDept: hitung(arr, (r) => r.departmentId, d.departments),
    perKategori: hitung(arr, (r) => r.categoryId, d.categories),
    // Deret dari `arr` yang sama dengan daftar & KPI: jumlah titik = jumlah laporan ditemukan.
    tren: hariTren(rentang, today, perHari.keys()).map((tanggal) => ({ tanggal, n: perHari.get(tanggal) ?? 0 })),
    perhatian: arr
      .filter((r) => belumSelesai(r) && (r.priority === 'CRITICAL' || isOverdue(r, today)))
      .sort((a, b) => PRIOR[a.priority] - PRIOR[b.priority] || (a.dueDate ?? '').localeCompare(b.dueDate ?? ''))
      .slice(0, 5)
      .map((r) => keBaris(r, today)),
  };
}

/**
 * Tugas aktif PIC (revisi tahap 2, 7): OPEN + ON PROGRESS, tidak diarsip,
 * ditugaskan ke nama pengguna. Dihitung lewat `saring` dengan predikat yang
 * sama seperti daftar tujuan `/my-problem?tab=ditugaskan&status=OPEN,ON_PROGRESS`
 * (sumber bawaan daftar itu: Problem Report/MANUAL), jadi angkanya selalu sama.
 * Sebelumnya WAITING ikut dihitung.
 */
export function jumlahTugasPic(user: SessionUser): number {
  return saring(user, { status: [...STATUS_TUGAS_AKTIF], arsip: false }, (r) => ditugaskanKe(user.id)(r) && r.source === 'MANUAL').length;
}
