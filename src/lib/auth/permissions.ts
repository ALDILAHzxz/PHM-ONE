/**
 * Matriks izin PRD §4.2. Satu-satunya tempat keputusan "boleh atau tidak".
 * Dipakai repository (ruang lingkup), halaman (tampilkan aksi), dan route handler
 * (assertCan). Fungsi murni.
 */
import { ymd, selisihHari } from '../format';
import { alasanEskalasi, terlibatLangsung } from '../report/status';
import type { JarwoReport, MediaKind, ProblemReport, User } from '../types';
import { ROLE_LABEL } from '../constants';

export type Aktor = Pick<User, 'id' | 'role' | 'departmentId' | 'canManagePo'>;

export type Aksi =
  | 'department.filter'
  | 'report.view'
  | 'report.create'
  | 'report.createOnBehalf'
  | 'report.edit'
  | 'report.handle' // OPEN → ON_PROGRESS ⇄ WAITING + isian penanganan
  | 'report.submit'
  | 'report.validate' // berlaku untuk Validasi dan Tolak
  | 'report.cancel'
  | 'report.archive'
  | 'report.correct'
  | 'media.upload'
  | 'reaction.toggle'
  | 'subscription.toggle'
  | 'jarwo.map'
  | 'jarwo.createReport'
  | 'myproblem.view'
  | 'validation.view'
  | 'analysis.view'
  | 'report.export'
  | 'po.view'
  | 'po.manage'
  | 'admin.access';

export interface Sumber {
  report?: ProblemReport;
  /** Semua pengguna; diperlukan untuk menghitung eskalasi. */
  users?: User[];
  now?: Date;
  mediaKind?: MediaKind;
  jarwo?: JarwoReport;
  departmentId?: string;
  /** Kapan laporan COMPLETED/CANCELLED ditutup; untuk arsip. */
  closedAt?: string | null;
}

export type Hasil = { ok: true } | { ok: false; reason: string };

const YA: Hasil = { ok: true };
const tidak = (reason: string): Hasil => ({ ok: false, reason });

export const isLintasDepartemen = (u: Pick<Aktor, 'role'>) => u.role === 'PIMPINAN' || u.role === 'ADMIN';
const isPengelolaDept = (u: Pick<Aktor, 'role'>) => u.role === 'LEADER' || u.role === 'KADEPT';

/** Pengguna yang tercantum sebagai PIC, atau Leader/Kadept departemen PIC (§5.1). */
export function isPic(u: Aktor, r: Pick<ProblemReport, 'picUserIds' | 'picDepartmentIds'>): boolean {
  if (u.role === 'PIMPINAN' || u.role === 'ADMIN') return false;
  return r.picUserIds.includes(u.id) || (isPengelolaDept(u) && r.picDepartmentIds.includes(u.departmentId));
}

/**
 * Ruang lingkup PRIBADI (§4.1): laporan yang terkait langsung dengan orang
 * ini. Dipakai untuk "Dashboard Saya" dan "My Problem", yang memang personal.
 * Untuk hak BACA pakai `bisaBaca`, yang lebih luas.
 */
export function dalamLingkup(u: Aktor, r: ProblemReport): boolean {
  if (isLintasDepartemen(u)) return true;
  if (r.createdById === u.id || r.reportedForId === u.id || r.picUserIds.includes(u.id)) return true;
  if (isPengelolaDept(u)) return r.departmentId === u.departmentId || r.picDepartmentIds.includes(u.departmentId);
  return false;
}

/**
 * Ruang lingkup BACA (ALR-01).
 *
 * Karyawan menerima notifikasi "departemen Anda PIC" tetapi dulu tidak bisa
 * membukanya: pembatasannya lebih ketat daripada sistem berjalan, dan
 * notifikasi yang tidak bisa ditindaklanjuti membuat orang berhenti membaca
 * notifikasi. Sejak sini Karyawan boleh MEMBACA laporan departemennya sendiri
 * dan laporan yang departemennya menjadi PIC. Hak mengubah tidak ikut melebar:
 * `report.edit`, `report.handle`, dan kawan-kawan tetap memakai aturannya
 * masing-masing, dan `dalamLingkup` tetap sempit untuk tampilan pribadi.
 */
export function bisaBaca(u: Aktor, r: ProblemReport): boolean {
  if (dalamLingkup(u, r)) return true;
  return u.role === 'KARYAWAN' && (r.departmentId === u.departmentId || r.picDepartmentIds.includes(u.departmentId));
}

export function check(u: Aktor, aksi: Aksi, s: Sumber = {}): Hasil {
  const r = s.report;
  const now = s.now ?? new Date();
  const butuhLaporan = () => tidak('Laporan tidak ditemukan.');

  switch (aksi) {
    case 'department.filter':
      return isLintasDepartemen(u) ? YA : tidak('Departemen Anda dikunci oleh Admin.');

    case 'report.view':
      if (!r) return butuhLaporan();
      return bisaBaca(u, r) ? YA : tidak('Laporan ini di luar ruang lingkup Anda.');

    case 'report.create':
      return u.role === 'PIMPINAN' ? tidak('Pimpinan tidak membuat problem report.') : YA;

    case 'report.createOnBehalf':
      if (u.role !== 'ADMIN' && !isPengelolaDept(u))
        return tidak('Hanya Leader, Kepala Departemen, atau Admin yang bisa melapor atas nama orang lain.');
      if (s.departmentId && u.role !== 'ADMIN' && s.departmentId !== u.departmentId)
        return tidak('Anda hanya bisa melapor atas nama anggota departemen Anda.');
      return YA;

    case 'report.edit': {
      if (!r) return butuhLaporan();
      const berhak =
        u.role === 'ADMIN' ||
        (u.role !== 'PIMPINAN' && r.createdById === u.id) ||
        (isPengelolaDept(u) && r.departmentId === u.departmentId);
      if (!berhak) return tidak('Hanya pembuat, Leader/Kadept departemen pelapor, atau Admin yang bisa mengubah laporan.');
      return r.status === 'OPEN' ? YA : tidak('Laporan hanya bisa diubah saat berstatus OPEN.');
    }

    case 'report.handle':
      if (!r) return butuhLaporan();
      return u.role === 'ADMIN' || isPic(u, r) ? YA : tidak('Hanya PIC yang bisa menangani laporan ini.');

    case 'report.submit':
      if (!r) return butuhLaporan();
      return isPic(u, r) ? YA : tidak('Hanya PIC yang bisa mengajukan selesai.');

    case 'report.validate': {
      if (!r) return butuhLaporan();
      if (u.role !== 'KADEPT' && u.role !== 'PIMPINAN')
        return tidak('Hanya Kepala Departemen PIC (atau Pimpinan pada antrean eskalasi) yang bisa memvalidasi.');
      if (terlibatLangsung(u.id, r)) return tidak('Anda tidak bisa memvalidasi laporan yang Anda buat atau tangani sendiri.');
      if (u.role === 'KADEPT')
        return r.picDepartmentIds.includes(u.departmentId) ? YA : tidak('Validator adalah Kepala Departemen dari departemen PIC.');
      return alasanEskalasi(r, s.users ?? [], now) !== null
        ? YA
        : tidak('Pimpinan hanya memvalidasi laporan di antrean eskalasi.');
    }

    case 'report.cancel': {
      if (!r) return butuhLaporan();
      const pengelola = u.role === 'ADMIN' || (isPengelolaDept(u) && r.departmentId === u.departmentId);
      // Revisi tahap 2 (4): pelapor boleh membatalkan laporannya sendiri, dengan
      // predikat yang sama seperti "Ubah Laporan" (Pimpinan tidak), hanya saat OPEN.
      const pelapor = u.role !== 'PIMPINAN' && r.createdById === u.id;
      if (!pengelola && !pelapor)
        return tidak('Hanya pelapor, Leader/Kadept departemen pelapor, atau Admin yang bisa membatalkan laporan.');
      if (!pengelola)
        return r.status === 'OPEN' ? YA : tidak('Pelapor hanya bisa membatalkan laporan yang masih OPEN.');
      return r.status === 'OPEN' || r.status === 'ON_PROGRESS' || r.status === 'WAITING'
        ? YA
        : tidak('Laporan pada status ini tidak bisa dibatalkan.');
    }

    case 'report.archive': {
      if (!r) return butuhLaporan();
      const berhak = u.role === 'ADMIN' || (u.role === 'KADEPT' && dalamLingkup(u, r));
      if (!berhak) return tidak('Hanya Kepala Departemen atau Admin yang bisa mengarsipkan.');
      if (r.archived) return tidak('Laporan sudah diarsipkan.');
      if (r.status !== 'COMPLETED' && r.status !== 'CANCELLED')
        return tidak('Hanya laporan COMPLETED atau CANCELLED yang bisa diarsipkan.');
      return s.closedAt && selisihHari(s.closedAt, ymd(now)) > 30
        ? YA
        : tidak('Laporan baru bisa diarsipkan setelah ditutup lebih dari 30 hari.');
    }

    case 'report.correct':
      if (!r) return butuhLaporan();
      if (u.role !== 'ADMIN') return tidak('Koreksi laporan COMPLETED hanya oleh Admin.');
      return r.status === 'COMPLETED' ? YA : tidak('Koreksi hanya untuk laporan COMPLETED.');

    case 'media.upload': {
      if (!r) return butuhLaporan();
      if (s.mediaKind === 'FOTO_BEFORE' || s.mediaKind === 'VIDEO_BEFORE') {
        // FRM-07: bukti Before boleh ditambah selama laporan belum ditutup.
        // Dulu ini ikut `report.edit`, yang hanya berlaku saat OPEN — pelapor
        // jadi tidak bisa melengkapi fotonya sendiri begitu PIC mulai bekerja.
        const berhak =
          u.role === 'ADMIN' ||
          (u.role !== 'PIMPINAN' && (r.createdById === u.id || r.reportedForId === u.id)) ||
          (isPengelolaDept(u) && r.departmentId === u.departmentId) ||
          isPic(u, r);
        if (!berhak) return tidak('Hanya pelapor, PIC, Leader/Kadept departemen pelapor, atau Admin yang bisa menambah bukti Before.');
        return r.status !== 'COMPLETED' && r.status !== 'CANCELLED'
          ? YA
          : tidak('Laporan sudah ditutup, bukti tidak bisa diubah lagi.');
      }
      if (u.role !== 'ADMIN' && !isPic(u, r)) return tidak('Hanya PIC yang bisa mengunggah bukti After.');
      return r.status === 'ON_PROGRESS' ? YA : tidak('Bukti After diunggah saat laporan berstatus ON PROGRESS.');
    }

    case 'reaction.toggle':
      // ALR-08: apresiasi terbuka untuk semua role yang boleh membaca laporan,
      // tetapi tidak untuk pekerjaan sendiri — poin yang bisa diberikan ke diri
      // sendiri tidak berarti apa-apa di peringkat MPR.
      if (!r) return butuhLaporan();
      if (!bisaBaca(u, r)) return tidak('Laporan ini di luar ruang lingkup Anda.');
      if (r.status !== 'COMPLETED') return tidak('Apresiasi hanya untuk laporan COMPLETED.');
      return terlibatLangsung(u.id, r) ? tidak('Apresiasi tidak bisa diberikan untuk laporan Anda sendiri.') : YA;

    case 'subscription.toggle':
      if (!r) return butuhLaporan();
      return bisaBaca(u, r) ? YA : tidak('Laporan ini di luar ruang lingkup Anda.');

    case 'jarwo.map':
    case 'jarwo.createReport':
      if (u.role === 'ADMIN') return YA;
      if (!isPengelolaDept(u)) return tidak('Hanya Leader, Kepala Departemen, atau Admin.');
      if (s.departmentId && s.departmentId !== u.departmentId) return tidak('Anda hanya bisa memetakan ke departemen Anda sendiri.');
      if (s.jarwo && s.jarwo.departmentId !== null && s.jarwo.departmentId !== u.departmentId)
        return tidak('Laporan Jarwo ini milik departemen lain.');
      return YA;

    case 'myproblem.view':
      return u.role === 'KARYAWAN' || isPengelolaDept(u) ? YA : tidak(khusus('KARYAWAN', 'LEADER', 'KADEPT'));

    case 'validation.view':
      return u.role === 'KADEPT' || u.role === 'PIMPINAN' ? YA : tidak(khusus('KADEPT', 'PIMPINAN'));

    case 'analysis.view':
    case 'report.export':
      return u.role === 'KARYAWAN' ? tidak(khusus('LEADER', 'KADEPT', 'PIMPINAN', 'ADMIN')) : YA;

    case 'po.view':
      return u.canManagePo || isLintasDepartemen(u) ? YA : tidak('Anda belum diberi akses Purchase Order oleh Admin.');

    case 'po.manage':
      if (u.role === 'PIMPINAN') return tidak('Pimpinan hanya melihat Purchase Order.');
      return u.canManagePo || u.role === 'ADMIN' ? YA : tidak('Anda belum diberi akses Purchase Order oleh Admin.');

    case 'admin.access':
      return u.role === 'ADMIN' ? YA : tidak(khusus('ADMIN'));
  }
}

function khusus(...role: User['role'][]): string {
  return `Khusus ${role.map((x) => ROLE_LABEL[x]).join(', ')}.`;
}

export const can = (u: Aktor, aksi: Aksi, s?: Sumber) => check(u, aksi, s).ok;

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(pesan: string) {
    super(pesan);
    this.name = 'ForbiddenError';
  }
}

/** Wajib dipanggil setiap aksi tulis (AUTH-04). Gagal → 403. */
export function assertCan(u: Aktor, aksi: Aksi, s?: Sumber): void {
  const h = check(u, aksi, s);
  if (!h.ok) throw new ForbiddenError(h.reason);
}
