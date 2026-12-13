/**
 * Mesin status dan aturan validasi (PRD §5). Fungsi murni, tanpa akses data.
 */
import { ESKALASI_OVERDUE, SLA_HARI_KERJA } from '../constants';
import { selisihHari, tambahHari, ymd } from '../format';
import type { Priority, ProblemReport, ReportHistory, ReportStatus, User } from '../types';

export const TRANSITIONS: Record<ReportStatus, readonly ReportStatus[]> = {
  OPEN: ['ON_PROGRESS', 'CANCELLED'],
  ON_PROGRESS: ['WAITING', 'PENDING_VALIDATION', 'CANCELLED'],
  WAITING: ['ON_PROGRESS', 'PENDING_VALIDATION', 'CANCELLED'],
  PENDING_VALIDATION: ['COMPLETED', 'ON_PROGRESS'],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(dari: ReportStatus, ke: ReportStatus): boolean {
  return TRANSITIONS[dari].includes(ke);
}

/** Overdue adalah turunan, bukan status tersimpan. */
export function isOverdue(r: Pick<ProblemReport, 'dueDate' | 'status'>, hariIni: string): boolean {
  return r.dueDate !== null && r.dueDate < hariIni && r.status !== 'COMPLETED' && r.status !== 'CANCELLED';
}

/**
 * Berapa hari laporan sudah MELEWATI target (DSH-03). Nol bila belum lewat
 * atau tidak punya target. Ini bukan umur laporan: umur dihitung dari tanggal
 * kejadian, lewat target dihitung dari `dueDate`.
 */
export function lewatTargetHari(r: Pick<ProblemReport, 'dueDate' | 'status' | 'verifiedAt'>, hariIni: string): number {
  // Revisi tahap 2 (5): laporan yang dibatalkan tidak pernah "lewat target".
  if (!r.dueDate || r.status === 'CANCELLED') return 0;
  const akhir = r.status === 'COMPLETED' && r.verifiedAt ? ymd(r.verifiedAt) : hariIni;
  return Math.max(0, selisihHari(r.dueDate, akhir));
}

/**
 * Umur laporan dalam hari: sampai selesai, atau sampai hari ini.
 *
 * Revisi tahap 2 (5) mengubah HANYA cabang CANCELLED: umur berhenti pada
 * waktu pembatalan (`akhirBatal`, dari `waktuBatal()`), bukan terus bertambah.
 * Tanpa waktu pembatalan yang diketahui, perilaku lama (sampai hari ini) dipakai.
 */
export function agingHari(
  r: Pick<ProblemReport, 'reportedAt' | 'status' | 'verifiedAt' | 'cancelledAt'>,
  hariIni: string,
  akhirBatal?: string | null,
): number {
  let akhir = r.status === 'COMPLETED' && r.verifiedAt ? ymd(r.verifiedAt) : hariIni;
  if (r.status === 'CANCELLED') {
    const t = akhirBatal ?? r.cancelledAt;
    if (t && ymd(t) < hariIni) akhir = ymd(t);
  }
  return Math.max(0, selisihHari(r.reportedAt, akhir));
}

export type SumberWaktuBatal = 'cancelledAt' | 'riwayat' | 'updatedAt';

/**
 * Kapan laporan CANCELLED dibatalkan (revisi tahap 2, 5). Urutan cadangan:
 * 1. `cancelledAt` — dicatat sejak revisi tahap 2 (4);
 * 2. waktu entri perubahan status TERAKHIR di Riwayat — data lama;
 * 3. `updatedAt` — tidak ada di model data saat ini; dibaca bila suatu saat ada.
 * `null` bila bukan CANCELLED atau tidak ada satu pun.
 */
export function waktuBatal(
  r: Pick<ProblemReport, 'status' | 'cancelledAt'> & { updatedAt?: string },
  riwayat: readonly Pick<ReportHistory, 'toStatus' | 'createdAt'>[],
): { iso: string; sumber: SumberWaktuBatal } | null {
  if (r.status !== 'CANCELLED') return null;
  if (r.cancelledAt) return { iso: r.cancelledAt, sumber: 'cancelledAt' };
  const terakhir = riwayat
    .filter((h) => h.toStatus)
    .reduce<string | null>((m, h) => (m === null || h.createdAt > m ? h.createdAt : m), null);
  if (terakhir) return { iso: terakhir, sumber: 'riwayat' };
  if (r.updatedAt) return { iso: r.updatedAt, sumber: 'updatedAt' };
  return null;
}

/** Laporan yang sudah ditutup — dikelompokkan di bawah pada urutan "Target terdekat". */
export const sudahDitutup = (r: Pick<ProblemReport, 'status'>) => r.status === 'COMPLETED' || r.status === 'CANCELLED';

// --- Syarat Ajukan Selesai (§5.1) -------------------------------------------

export interface DataPenanganan {
  jenis: ProblemReport['jenis'];
  rootCause?: string;
  actionDescription?: string;
  completionDate?: string;
  fotoAfter: number;
}

export interface SyaratKurang {
  field: 'rootCause' | 'actionDescription' | 'completionDate' | 'fotoAfter';
  label: string;
}

export function syaratAjukanSelesai(d: DataPenanganan, hariIni: string): SyaratKurang[] {
  const kurang: SyaratKurang[] = [];
  if (d.jenis !== 'IMPROVEMENT' && !d.rootCause?.trim()) kurang.push({ field: 'rootCause', label: 'Root cause' });
  if (!d.actionDescription?.trim()) kurang.push({ field: 'actionDescription', label: 'Deskripsi tindakan' });
  if (!d.completionDate) kurang.push({ field: 'completionDate', label: 'Tanggal selesai' });
  else if (d.completionDate > hariIni)
    kurang.push({ field: 'completionDate', label: 'Tanggal selesai (tidak boleh melewati hari ini)' });
  if (d.fotoAfter < 1) kurang.push({ field: 'fotoAfter', label: 'Foto After' });
  return kurang;
}

// --- Larangan validasi diri dan eskalasi (§5.2, §5.3) --------------------------

type DataValidator = Pick<
  ProblemReport,
  'createdById' | 'submittedForValidationById' | 'picUserIds' | 'picDepartmentIds' | 'status' | 'submittedForValidationAt'
>;

/** §5.2 butir 1. */
export function terlibatLangsung(userId: string, r: Pick<DataValidator, 'createdById' | 'submittedForValidationById' | 'picUserIds'>): boolean {
  return userId === r.createdById || userId === r.submittedForValidationById || r.picUserIds.includes(userId);
}

type DataKadept = Pick<User, 'id' | 'role' | 'departmentId' | 'status'>;

const kadeptPic = <U extends DataKadept>(r: Pick<DataValidator, 'picDepartmentIds'>, users: U[]) =>
  users.filter((u) => u.role === 'KADEPT' && u.status !== 'INACTIVE' && r.picDepartmentIds.includes(u.departmentId));

/** Kadept departemen PIC yang sah memvalidasi laporan ini. */
export function validatorSah<U extends DataKadept>(r: DataValidator, users: U[]): U[] {
  return kadeptPic(r, users).filter((u) => !terlibatLangsung(u.id, r));
}

/** Jumlah hari kerja (Senin–Jumat) setelah tanggal `dari` sampai dengan `sampai`. */
export function hariKerjaBerlalu(dari: string | Date, sampai: string | Date): number {
  const akhir = ymd(sampai);
  let hari = ymd(dari);
  let n = 0;
  while (hari < akhir) {
    hari = tambahHari(hari, 1);
    const d = new Date(`${hari}T00:00:00Z`).getUTCDay();
    if (d !== 0 && d !== 6) n++;
  }
  return n;
}

/** Maju `n` hari kerja (Senin–Jumat) dari `dari`. */
export function tambahHariKerja(dari: string, n: number): string {
  let hari = dari;
  let sisa = n;
  while (sisa > 0) {
    hari = tambahHari(hari, 1);
    const d = new Date(`${hari}T00:00:00Z`).getUTCDay();
    if (d !== 0 && d !== 6) sisa--;
  }
  return hari;
}

/**
 * Target selesai usulan dari priority (ALR-04). **Aturan demo**: angkanya ada
 * di `SLA_HARI_KERJA` dan belum dikonfirmasi PHM. Hanya mengisi awal kolom
 * Target; pelapor tetap bisa menggantinya.
 */
export const targetDariPriority = (tanggalLapor: string, priority: Priority): string =>
  tambahHariKerja(tanggalLapor, SLA_HARI_KERJA[priority]);

export const BATAS_HARI_KERJA_VALIDASI = 3;

export type TingkatOverdue = 'KADEPT' | 'PIMPINAN' | null;

/**
 * Eskalasi laporan yang lewat target (ALR-04). **Aturan demo.** Dihitung,
 * tidak disimpan: hasilnya selalu mengikuti `dueDate` terbaru.
 */
export function tingkatEskalasiOverdue(r: Pick<ProblemReport, 'dueDate' | 'status' | 'verifiedAt'>, hariIni: string): TingkatOverdue {
  if (!isOverdue(r, hariIni)) return null;
  const n = hariKerjaBerlalu(r.dueDate!, hariIni);
  if (n >= ESKALASI_OVERDUE.pimpinan) return 'PIMPINAN';
  if (n >= ESKALASI_OVERDUE.kadept) return 'KADEPT';
  return null;
}

export type AlasanEskalasi = 'KADEPT_PELAPOR' | 'KADEPT_PIC' | 'TANPA_KADEPT' | 'LEWAT_BATAS';

export const ALASAN_ESKALASI_LABEL: Record<AlasanEskalasi, string> = {
  KADEPT_PELAPOR: 'Kadept adalah pelapor',
  KADEPT_PIC: 'Kadept ikut menangani',
  TANPA_KADEPT: 'Belum ada Kadept aktif di departemen PIC',
  LEWAT_BATAS: 'Menunggu > 3 hari kerja',
};

/** `null` bila laporan tidak (perlu) dieskalasi ke Pimpinan. */
export function alasanEskalasi(r: DataValidator, users: DataKadept[], now: Date): AlasanEskalasi | null {
  if (r.status !== 'PENDING_VALIDATION') return null;
  if (validatorSah(r, users).length === 0) {
    const kadept = kadeptPic(r, users);
    if (kadept.length === 0) return 'TANPA_KADEPT';
    return kadept.some((u) => u.id === r.createdById) ? 'KADEPT_PELAPOR' : 'KADEPT_PIC';
  }
  if (r.submittedForValidationAt && hariKerjaBerlalu(r.submittedForValidationAt, now) > BATAS_HARI_KERJA_VALIDASI)
    return 'LEWAT_BATAS';
  return null;
}
