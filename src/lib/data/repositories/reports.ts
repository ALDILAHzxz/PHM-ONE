import 'server-only';
import { bisaBaca, dalamLingkup, isLintasDepartemen } from '../../auth/permissions';
import { ymd } from '../../format';
import type { FilterLaporan } from '../../report/query';
import {
  agingHari, alasanEskalasi, isOverdue, lewatTargetHari, sudahDitutup, validatorSah, terlibatLangsung, waktuBatal, type AlasanEskalasi,
} from '../../report/status';
import type { Page, ProblemReport, ReportHistory, ReportMedia, SessionUser } from '../../types';
import { db } from '../store';

export interface BarisLaporan extends ProblemReport {
  departmentName: string;
  locationName: string | null;
  machineName: string;
  categoryName: string | null;
  picDepartments: string[];
  picUsers: { id: string; name: string }[];
  createdByName: string;
  reportedForName: string | null;
  overdue: boolean;
  ditolak: boolean;
  /** Umur laporan sejak kejadian, dalam hari. */
  aging: number;
  /** Berapa hari laporan melewati target (DSH-03). Nol bila belum lewat. */
  lewatTarget: number;
  apresiasi: number;
}

export const hariIni = () => ymd(new Date());

const nama = <T extends { id: string; name: string }>(arr: T[], id: string | null | undefined) =>
  id ? (arr.find((x) => x.id === id)?.name ?? null) : null;

export function namaUser(id: string | null | undefined): string | null {
  return nama(db().users, id);
}

/** PIC yang ditunjuk namanya — tab "Ditugaskan ke Saya" dan kartu tugas Dashboard. */
export const ditugaskanKe = (userId: string) => (r: Pick<ProblemReport, 'picUserIds'>) => r.picUserIds.includes(userId);

/** Aging dengan waktu pembatalan dari Riwayat bila perlu (revisi tahap 2, 5). */
export function agingLaporan(r: ProblemReport, today = hariIni()): number {
  return agingHari(r, today, r.status === 'CANCELLED' ? waktuBatal(r, db().history.get(r.id) ?? [])?.iso : undefined);
}

export function keBaris(r: ProblemReport, today = hariIni()): BarisLaporan {
  const d = db();
  return {
    ...r,
    departmentName: nama(d.departments, r.departmentId) ?? '–',
    locationName: nama(d.locations, r.locationId),
    machineName: nama(d.machines, r.machineId) ?? '–',
    categoryName: nama(d.categories, r.categoryId),
    picDepartments: r.picDepartmentIds.map((id) => nama(d.departments, id) ?? id),
    picUsers: r.picUserIds.map((id) => ({ id, name: namaUser(id) ?? id })),
    createdByName: namaUser(r.createdById) ?? '–',
    reportedForName: namaUser(r.reportedForId),
    overdue: isOverdue(r, today),
    ditolak: r.wasRejected && r.verificationResult === 'DITOLAK' && (r.status === 'ON_PROGRESS' || r.status === 'WAITING'),
    aging: agingLaporan(r, today),
    lewatTarget: lewatTargetHari(r, today),
    apresiasi: d.reactions.reduce((n, x) => n + (x.reportId === r.id ? 1 : 0), 0),
  };
}

const BOBOT_PRIORITY = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as const;

/**
 * Ruang lingkup daftar.
 *
 * - `pribadi` (bawaan): hanya laporan yang terkait langsung dengan pengguna.
 *   Dipakai Dashboard Saya dan My Problem, yang memang bersifat personal.
 * - `baca`: tambah laporan departemen yang boleh dibaca (ALR-01). Dipakai
 *   daftar Problem Report dan ekspornya, supaya Karyawan bisa ikut membaca
 *   dan membantu laporan departemennya seperti di sistem berjalan.
 */
export type Lingkup = 'pribadi' | 'baca';

/** Saring laporan dalam ruang lingkup pengguna. Semua daftar & statistik lewat sini. */
export function saring(
  user: SessionUser, f: Partial<FilterLaporan>, predikat?: (r: ProblemReport) => boolean, lingkup: Lingkup = 'pribadi',
): ProblemReport[] {
  const d = db();
  const today = hariIni();
  const q = f.q?.toLowerCase() ?? '';
  const dept = isLintasDepartemen(user) ? f.dept : '';
  const statusSet = f.status ?? [];
  const terlihat = lingkup === 'baca' ? bisaBaca : dalamLingkup;

  return d.reports.filter((r) => {
    if (f.arsip !== 'semua' && r.archived !== Boolean(f.arsip)) return false;
    if (!terlihat(user, r)) return false;
    if (dept && r.departmentId !== dept) return false;
    if (statusSet.length || f.overdue) {
      const cocok = statusSet.includes(r.status) || (f.overdue && isOverdue(r, today));
      if (!cocok) return false;
    }
    if (f.priority?.length && !f.priority.includes(r.priority)) return false;
    if (f.kategori?.length && (!r.categoryId || !f.kategori.includes(r.categoryId))) return false;
    if (f.jenis && r.jenis !== f.jenis) return false;
    if (f.pic && !r.picUserIds.includes(f.pic)) return false;
    if (f.dari || f.sampai) {
      const t = ymd(r.reportedAt);
      if (f.dari && t < f.dari) return false;
      if (f.sampai && t > f.sampai) return false;
    }
    if (q) {
      const teks = [
        r.reportNumber, r.description, nama(d.machines, r.machineId), nama(d.locations, r.locationId), r.sourceId,
        ...r.picUserIds.map(namaUser), ...r.picDepartmentIds.map((x) => nama(d.departments, x)),
      ].join(' ').toLowerCase();
      if (!teks.includes(q)) return false;
    }
    return predikat ? predikat(r) : true;
  });
}

export function urutkan(arr: ProblemReport[], urut: FilterLaporan['urut']): ProblemReport[] {
  const baru = (a: ProblemReport, b: ProblemReport) => b.reportedAt.localeCompare(a.reportedAt) || b.id.localeCompare(a.id);
  const today = hariIni();
  const s = [...arr];
  switch (urut) {
    case 'tertua': return s.sort((a, b) => -baru(a, b));
    // Revisi tahap 2 (5): laporan belum selesai lebih dulu (target terdekat di atas),
    // COMPLETED & CANCELLED di bawah — kelompok bawah juga urut target.
    case 'target':
      return s.sort(
        (a, b) =>
          Number(sudahDitutup(a)) - Number(sudahDitutup(b)) || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999') || baru(a, b),
      );
    case 'aging': {
      const umur = new Map(s.map((r) => [r.id, agingLaporan(r, today)]));
      return s.sort((a, b) => umur.get(b.id)! - umur.get(a.id)! || baru(a, b));
    }
    case 'priority': return s.sort((a, b) => BOBOT_PRIORITY[a.priority] - BOBOT_PRIORITY[b.priority] || baru(a, b));
    default: return s.sort(baru);
  }
}

/** Paginasi dilakukan di sini (DPR-LIST-03), bukan di komponen. */
export function halamankan<T>(arr: T[], page: number, pageSize: number): Page<T> {
  const akhir = Math.max(1, Math.ceil(arr.length / pageSize));
  const p = Math.min(Math.max(1, page), akhir);
  return { items: arr.slice((p - 1) * pageSize, p * pageSize), total: arr.length, page: p, pageSize };
}

export function daftarLaporan(
  user: SessionUser, f: FilterLaporan, page: number, pageSize: number, predikat?: (r: ProblemReport) => boolean, lingkup: Lingkup = 'pribadi',
): Page<BarisLaporan> {
  const today = hariIni();
  const h = halamankan(urutkan(saring(user, f, predikat, lingkup), f.urut), page, pageSize);
  return { ...h, items: h.items.map((r) => keBaris(r, today)) };
}

export function cariLaporan(idAtauNomor: string): ProblemReport | null {
  const d = db();
  return d.reportIndex.get(idAtauNomor) ?? d.reports.find((r) => r.reportNumber === idAtauNomor) ?? null;
}

export function riwayat(reportId: string): ReportHistory[] {
  return [...(db().history.get(reportId) ?? [])].reverse();
}

export function mediaLaporan(reportId: string): ReportMedia[] {
  return db().media.get(reportId) ?? [];
}

export function sosialLaporan(user: SessionUser, reportId: string): { sudahApresiasi: boolean; langganan: string[] } {
  const d = db();
  return {
    sudahApresiasi: d.reactions.some((x) => x.reportId === reportId && x.userId === user.id),
    langganan: d.subscriptions.filter((x) => x.subscriberId === user.id).map((x) => x.picUserId),
  };
}

/** Kapan laporan ditutup (validasi atau pembatalan). Untuk arsip. */
export function waktuTutup(r: ProblemReport): string | null {
  if (r.status === 'COMPLETED') return r.verifiedAt ?? null;
  if (r.status === 'CANCELLED')
    return (db().history.get(r.id) ?? []).find((h) => h.action === 'CANCELLED')?.createdAt ?? null;
  return null;
}

// --- Antrean validasi (VAL-01, VAL-05) ----------------------------------------

export interface BarisValidasi extends BarisLaporan {
  alasan: AlasanEskalasi | null;
  diajukanOleh: string;
  media: ReportMedia[];
}

function antrean(user: SessionUser): ProblemReport[] {
  const d = db();
  const now = new Date();
  return d.reports.filter((r) => {
    if (r.status !== 'PENDING_VALIDATION' || terlibatLangsung(user.id, r)) return false;
    if (user.role === 'KADEPT') return r.picDepartmentIds.includes(user.departmentId);
    if (user.role === 'PIMPINAN') return alasanEskalasi(r, d.users, now) !== null;
    return false;
  });
}

/** FIX-08: tampil di bagian "Dieskalasi ke Pimpinan" milik Kadept, tanpa tombol. */
export function eskalasiKadept(user: SessionUser): (BarisValidasi & { peran: string })[] {
  if (user.role !== 'KADEPT') return [];
  const d = db();
  const now = new Date();
  return d.reports
    .filter((r) => r.status === 'PENDING_VALIDATION' && r.picDepartmentIds.includes(user.departmentId) && terlibatLangsung(user.id, r))
    .sort((a, b) => (a.submittedForValidationAt ?? '').localeCompare(b.submittedForValidationAt ?? ''))
    .map((r) => ({
      ...keBaris(r),
      alasan: alasanEskalasi(r, d.users, now),
      diajukanOleh: namaUser(r.submittedForValidationById) ?? '–',
      media: mediaLaporan(r.id),
      peran: r.createdById === user.id ? 'pembuat' : r.submittedForValidationById === user.id ? 'pengaju' : 'PIC',
    }));
}

export function jumlahAntrean(user: SessionUser): number {
  return user.role === 'KADEPT' || user.role === 'PIMPINAN' ? antrean(user).length : 0;
}

export function antreanValidasi(user: SessionUser, q: string, page: number, pageSize: number): Page<BarisValidasi> {
  const d = db();
  const now = new Date();
  const kata = q.toLowerCase();
  const arr = antrean(user)
    .filter((r) => !kata || `${r.reportNumber} ${r.description}`.toLowerCase().includes(kata))
    .sort((a, b) => (a.submittedForValidationAt ?? '').localeCompare(b.submittedForValidationAt ?? ''));
  const h = halamankan(arr, page, pageSize);
  return {
    ...h,
    items: h.items.map((r) => ({
      ...keBaris(r),
      alasan: alasanEskalasi(r, d.users, now),
      diajukanOleh: namaUser(r.submittedForValidationById) ?? '–',
      media: mediaLaporan(r.id),
    })),
  };
}

/** Kalimat "menunggu validasi siapa" untuk panel aksi & dialog. */
export function penjelasanValidator(r: ProblemReport, sebagaiPengaju?: string): string {
  const d = db();
  const calon = validatorSah(sebagaiPengaju ? { ...r, submittedForValidationById: sebagaiPengaju } : r, d.users);
  if (calon.length === 0) return 'Pimpinan (eskalasi)';
  return `Kadept ${calon.map((u) => u.name).join(' / ')}`;
}
