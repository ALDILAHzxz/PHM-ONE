/** Rumus MPR (PRD §5.4, MPR-01, MPR-03). Fungsi murni. */
import { tambahBulan, ymd, ym } from '../format';
import { terlibatLangsung } from '../report/status';
import type { ProblemReport, ReportHistory } from '../types';

export const MIN_PROBLEM = 3;

export function median(arr: number[]): number | null {
  if (arr.length === 0) return null;
  const s = [...arr].sort((a, b) => a - b);
  const t = Math.floor(s.length / 2);
  return s.length % 2 ? s[t] : (s[t - 1] + s[t]) / 2;
}

const jam = (a: string, b: string) => Math.max(0, (Date.parse(b) - Date.parse(a)) / 3_600_000);

/** Dihitung untuk peringkat hanya bila COMPLETED dan divalidasi ORANG LAIN. */
export function tervalidasi(r: ProblemReport): boolean {
  return r.status === 'COMPLETED' && Boolean(r.verifiedById) && Boolean(r.verifiedAt) && !terlibatLangsung(r.verifiedById!, r);
}

/** "Tertutup sendiri": COMPLETED tanpa validator lain. Di prototipe selalu 0. */
export const tertutupSendiri = (arr: ProblemReport[]): ProblemReport[] => arr.filter((r) => r.status === 'COMPLETED' && !tervalidasi(r));

/** "Diselesaikan sendiri": pelapor sekaligus penyelesai, tanpa validasi orang lain. Selalu 0. */
export const diselesaikanSendiri = (arr: ProblemReport[]): ProblemReport[] =>
  arr.filter((r) => r.status === 'COMPLETED' && r.createdById === r.submittedForValidationById && !tervalidasi(r));

/** Waktu tanggap: laporan dibuat → pertama kali ON_PROGRESS. */
export function tanggap(r: ProblemReport, h: ReportHistory[]): { jam: number; oleh: string } | null {
  const x = h.find((k) => k.fromStatus === 'OPEN' && k.toStatus === 'ON_PROGRESS');
  return x ? { jam: jam(r.createdAt, x.createdAt), oleh: x.actorId } : null;
}

/** Waktu selesai: laporan dibuat → divalidasi. */
export const selesai = (r: ProblemReport): number | null => (tervalidasi(r) ? jam(r.createdAt, r.verifiedAt!) : null);

export interface Kpi {
  /** Laporan yang DIBUAT pada bulan ini. */
  masuk: number;
  /** Laporan yang DIVALIDASI pada bulan ini — termasuk yang dibuat bulan sebelumnya. */
  selesai: number;
  /** Dari `masuk`, yang belum COMPLETED/CANCELLED. Bukan `masuk - selesai`. */
  terbuka: number;
  medianTanggap: number | null;
  medianSelesai: number | null;
  /** Median jam dari pengajuan selesai sampai divalidasi Kadept (ALR-05). */
  medianValidasi: number | null;
  tertutupSendiri: number;
}

export interface BarisUser {
  userId: string;
  n: number;
  medianJam: number | null;
  apresiasi: number;
}

export interface BarisDept {
  departmentId: string;
  masuk: number;
  selesai: number;
  terbuka: number;
  /** Persentase laporan masuk bulan ini yang sudah tervalidasi. */
  rasio: number;
  medianJam: number | null;
  /** MPR-02: memenuhi minimal MIN_PROBLEM laporan, jadi boleh diberi peringkat. */
  cukup: boolean;
}

export interface SumberMpr {
  reports: ProblemReport[];
  history: (reportId: string) => ReportHistory[];
  apresiasi: (reportId: string) => number;
  deptUser: (userId: string) => string | null;
}

/**
 * MPR-05: membandingkan 1–6 Desember dengan November penuh menghasilkan
 * kesimpulan tren yang keliru. `hinggaTanggal` memotong bulan pembanding pada
 * tanggal yang sama, sehingga dua periode yang dibandingkan sama panjangnya.
 */
const dalamPeriode = (iso: string, bulan: string, hinggaTanggal?: number) =>
  ym(iso) === bulan && (hinggaTanggal === undefined || Number(ymd(iso).slice(8, 10)) <= hinggaTanggal);

export const masukBulan = (arr: ProblemReport[], bulan: string, hinggaTanggal?: number) =>
  arr.filter((r) => dalamPeriode(r.reportedAt, bulan, hinggaTanggal));
/** Selesai dihitung pada bulan validasinya, bukan bulan laporannya dibuat. */
export const selesaiBulan = (arr: ProblemReport[], bulan: string, hinggaTanggal?: number) =>
  arr.filter((r) => tervalidasi(r) && dalamPeriode(r.verifiedAt!, bulan, hinggaTanggal));
const terbuka = (r: ProblemReport) => r.status !== 'COMPLETED' && r.status !== 'CANCELLED';

export function kpi(s: SumberMpr, bulan: string, hinggaTanggal?: number): Kpi {
  const masuk = masukBulan(s.reports, bulan, hinggaTanggal);
  const done = selesaiBulan(s.reports, bulan, hinggaTanggal);
  const t = masuk.map((r) => tanggap(r, s.history(r.id))?.jam).filter((x): x is number => x !== undefined);
  return {
    masuk: masuk.length,
    selesai: done.length,
    terbuka: masuk.filter(terbuka).length,
    medianTanggap: median(t),
    medianSelesai: median(done.map((r) => selesai(r)!)),
    medianValidasi: median(done.filter((r) => r.submittedForValidationAt).map((r) => jam(r.submittedForValidationAt!, r.verifiedAt!))),
    tertutupSendiri: tertutupSendiri(masuk).length,
  };
}

/**
 * KPI bulan ini dan bulan lalu. Untuk bulan yang masih berjalan, `hinggaTanggal`
 * memotong KEDUA periode pada tanggal yang sama (MPR-05) sehingga "+/-" di
 * bawah angka membandingkan hal yang setara.
 */
export const kpiDuaBulan = (s: SumberMpr, bulan: string, hinggaTanggal?: number) => ({
  kini: kpi(s, bulan, hinggaTanggal),
  lalu: kpi(s, tambahBulan(bulan, -1), hinggaTanggal),
});

const urutUser = (a: BarisUser, b: BarisUser) =>
  b.n - a.n || (a.medianJam ?? Infinity) - (b.medianJam ?? Infinity) || b.apresiasi - a.apresiasi || a.userId.localeCompare(b.userId);

function kelompok<T>(arr: T[], kunci: (x: T) => string | null | undefined): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const k = kunci(x);
    if (!k) continue;
    const a = m.get(k);
    if (a) a.push(x);
    else m.set(k, [x]);
  }
  return m;
}

/** Penyelesai = pengguna yang mengajukan selesai, hanya laporan tervalidasi. */
export function penyelesai(s: SumberMpr, bulan: string): BarisUser[] {
  return [...kelompok(selesaiBulan(s.reports, bulan), (r) => r.submittedForValidationById)]
    .map(([userId, arr]) => ({
      userId,
      n: arr.length,
      medianJam: median(arr.map((r) => selesai(r)!)),
      apresiasi: arr.reduce((n, r) => n + s.apresiasi(r.id), 0),
    }))
    .sort(urutUser);
}

/** The Best Performance per pengguna: minimal 3 problem, juara 1–3. */
export const terbaikUser = (s: SumberMpr, bulan: string): BarisUser[] =>
  penyelesai(s, bulan)
    .filter((b) => b.n >= MIN_PROBLEM)
    .slice(0, 3);

/** The Best Performance per departemen penyelesai: minimal 3 problem, juara 1–3. */
export function terbaikDept(s: SumberMpr, bulan: string): (Omit<BarisUser, 'userId'> & { departmentId: string })[] {
  return [...kelompok(selesaiBulan(s.reports, bulan), (r) => (r.submittedForValidationById ? s.deptUser(r.submittedForValidationById) : null))]
    .map(([departmentId, arr]) => ({
      userId: departmentId,
      departmentId,
      n: arr.length,
      medianJam: median(arr.map((r) => selesai(r)!)),
      apresiasi: arr.reduce((n, r) => n + s.apresiasi(r.id), 0),
    }))
    .filter((b) => b.n >= MIN_PROBLEM)
    .sort(urutUser)
    .slice(0, 3);
}

/** Paling responsif: median waktu tanggap terendah, minimal 3 laporan. */
export function palingResponsif(s: SumberMpr, bulan: string, maks = 5): BarisUser[] {
  const t = masukBulan(s.reports, bulan)
    .map((r) => tanggap(r, s.history(r.id)))
    .filter((x) => x !== null);
  return [...kelompok(t, (x) => x.oleh)]
    .filter(([, a]) => a.length >= MIN_PROBLEM)
    .map(([userId, a]) => ({ userId, n: a.length, medianJam: median(a.map((x) => x.jam)), apresiasi: 0 }))
    .sort((a, b) => a.medianJam! - b.medianJam! || b.n - a.n || a.userId.localeCompare(b.userId))
    .slice(0, maks);
}

/**
 * Peringkat departemen PELAPOR: dari laporan yang dibuat departemen itu,
 * berapa persen yang sudah divalidasi. Beda dari `terbaikDept`, yang menghitung
 * departemen PENYELESAI — dua angka berbeda yang dulu terbaca seolah satu
 * (MPR-01), jadi keduanya sekarang diberi label berbeda di halaman.
 *
 * `cukup: false` menandai departemen dengan laporan < MIN_PROBLEM. Aturan
 * minimal 3 kini berlaku di SEMUA peringkat (MPR-02): dulu hanya Best
 * Performance yang memakainya, sehingga departemen dengan 1 laporan dan rasio
 * 100% bisa menjadi juara.
 */
export function peringkatDept(s: SumberMpr, bulan: string): BarisDept[] {
  return [...kelompok(masukBulan(s.reports, bulan), (r) => r.departmentId)]
    .map(([departmentId, arr]) => {
      const done = arr.filter(tervalidasi);
      return {
        departmentId,
        masuk: arr.length,
        selesai: done.length,
        terbuka: arr.filter(terbuka).length,
        rasio: arr.length ? (done.length / arr.length) * 100 : 0,
        medianJam: median(done.map((r) => selesai(r)!)),
        cukup: arr.length >= MIN_PROBLEM,
      };
    })
    .sort(
      (a, b) =>
        Number(b.cukup) - Number(a.cukup) || b.rasio - a.rasio || b.selesai - a.selesai || a.departmentId.localeCompare(b.departmentId),
    );
}

export function perKunci(arr: ProblemReport[], kunci: (r: ProblemReport) => string | null): { key: string; n: number }[] {
  return [...kelompok(arr, kunci)].map(([key, a]) => ({ key, n: a.length })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
}
