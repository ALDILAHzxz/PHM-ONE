/**
 * Penerima notifikasi (PRD NOTIF-01). Fungsi murni: laporan baru TIDAK pernah
 * disiarkan ke semua pengguna.
 */
import { ALASAN_ESKALASI_LABEL, alasanEskalasi, validatorSah, type TingkatOverdue } from '../report/status';
import type { Department, Notification, PicSubscription, ProblemReport, PurchaseOrder, User } from '../types';

export type Peristiwa =
  | { jenis: 'LAPORAN_BARU'; report: ProblemReport; actorId: string }
  | { jenis: 'DITUGASKAN'; report: ProblemReport; actorId: string; userIds: string[] }
  | { jenis: 'STATUS_BERUBAH'; report: ProblemReport; actorId: string }
  | { jenis: 'AJUKAN_SELESAI'; report: ProblemReport; actorId: string }
  | { jenis: 'DIVALIDASI'; report: ProblemReport; actorId: string }
  | { jenis: 'DITOLAK'; report: ProblemReport; actorId: string }
  /** ALR-04: `tingkat` menentukan sampai ke mana eskalasinya dibawa. */
  | { jenis: 'OVERDUE'; report: ProblemReport; tingkat?: TingkatOverdue }
  /** ALR-05: pengingat harian untuk antrean validasi yang menggantung. */
  | { jenis: 'ANTREAN_VALIDASI'; report: ProblemReport; hariKerja: number }
  | { jenis: 'PO_DIBUAT'; po: PurchaseOrder; actorId: string };

export interface Penerima {
  userId: string;
  type: Notification['type'];
  reason: string;
}

export interface Konteks {
  users: User[];
  departments: Department[];
  subscriptions: PicSubscription[];
  now: Date;
}

/** Jenis yang tidak bisa dimatikan pengguna (NOTIF-04). */
export const WAJIB: Notification['type'][] = ['NEED_VALIDATION', 'ASSIGNED_AS_PIC'];

export function penerima(p: Peristiwa, k: Konteks): Penerima[] {
  const hasil = new Map<string, Penerima>();
  const aktif = new Map(k.users.filter((u) => u.status !== 'INACTIVE').map((u) => [u.id, u]));
  const namaDept = (id: string) => k.departments.find((d) => d.id === id)?.name ?? id;
  const namaUser = (id: string) => aktif.get(id)?.name ?? 'pengguna lain';
  const pelaku = 'actorId' in p ? p.actorId : null;

  /** Alasan yang lebih dulu ditambahkan menang; pelaku tidak menotifikasi dirinya. */
  const tambah = (userId: string | null | undefined, type: Notification['type'], reason: string) => {
    if (!userId || userId === pelaku || !aktif.has(userId) || hasil.has(userId)) return;
    hasil.set(userId, { userId, type, reason });
  };

  switch (p.jenis) {
    case 'LAPORAN_BARU': {
      const r = p.report;
      for (const id of r.picUserIds) tambah(id, 'ASSIGNED_AS_PIC', 'Anda ditunjuk sebagai PIC');
      tambah(r.reportedForId, 'STATUS_CHANGED', `Laporan Anda dicatat oleh ${namaUser(r.createdById)}`);
      for (const u of aktif.values())
        if (r.picDepartmentIds.includes(u.departmentId))
          tambah(u.id, 'NEW_REPORT_FOR_DEPT', `Untuk Departemen ${namaDept(u.departmentId)} (departemen Anda PIC)`);
      for (const u of aktif.values())
        if (u.role === 'KADEPT' && u.departmentId === r.departmentId)
          tambah(u.id, 'NEW_REPORT_FOR_DEPT', `Laporan dari Departemen ${namaDept(r.departmentId)} (Anda Kepala Departemen)`);
      break;
    }
    case 'DITUGASKAN':
      for (const id of p.userIds) tambah(id, 'ASSIGNED_AS_PIC', 'Anda ditunjuk sebagai PIC');
      break;
    case 'STATUS_BERUBAH': {
      const r = p.report;
      tambah(r.createdById, 'STATUS_CHANGED', 'Laporan yang Anda buat');
      tambah(r.reportedForId, 'STATUS_CHANGED', 'Laporan atas nama Anda');
      for (const id of r.picUserIds) tambah(id, 'STATUS_CHANGED', 'Anda PIC laporan ini');
      for (const s of k.subscriptions)
        if (r.picUserIds.includes(s.picUserId))
          tambah(s.subscriberId, 'SUBSCRIBED_PIC_UPDATE', `Anda berlangganan PIC ${namaUser(s.picUserId)}`);
      break;
    }
    case 'AJUKAN_SELESAI': {
      const r = p.report;
      if (alasanEskalasi(r, k.users, k.now)) {
        for (const u of aktif.values())
          if (u.role === 'PIMPINAN') tambah(u.id, 'NEED_VALIDATION', 'Eskalasi: tidak ada Kadept yang sah memvalidasi');
      } else {
        for (const u of validatorSah(r, k.users))
          tambah(u.id, 'NEED_VALIDATION', `Menunggu validasi Anda (Kadept ${namaDept(u.departmentId)})`);
      }
      break;
    }
    case 'DIVALIDASI':
    case 'DITOLAK': {
      const r = p.report;
      const type = p.jenis === 'DIVALIDASI' ? 'VALIDATED' : 'REJECTED';
      const kata = p.jenis === 'DIVALIDASI' ? 'divalidasi' : 'ditolak Kadept';
      tambah(r.createdById, type, `Laporan Anda ${kata}`);
      tambah(r.reportedForId, type, `Laporan atas nama Anda ${kata}`);
      for (const id of r.picUserIds) tambah(id, type, `Laporan yang Anda tangani ${kata}`);
      tambah(r.submittedForValidationById, type, `Laporan yang Anda ajukan ${kata}`);
      break;
    }
    case 'OVERDUE': {
      const r = p.report;
      for (const id of r.picUserIds) tambah(id, 'OVERDUE', 'Anda PIC dan target sudah lewat');
      // ALR-04 (aturan demo): lewat 1 hari kerja → Kadept; lewat 3 → Pimpinan.
      // Sebelumnya hanya PIC dan Kadept yang dikabari, berapa lama pun lewatnya.
      if (p.tingkat === 'KADEPT' || p.tingkat === 'PIMPINAN' || p.tingkat === undefined)
        for (const u of aktif.values())
          if (u.role === 'KADEPT' && r.picDepartmentIds.includes(u.departmentId))
            tambah(u.id, 'OVERDUE', `Target lewat di Departemen ${namaDept(u.departmentId)} (Anda Kepala Departemen)`);
      if (p.tingkat === 'PIMPINAN')
        for (const u of aktif.values()) if (u.role === 'PIMPINAN') tambah(u.id, 'OVERDUE', 'Eskalasi: target lewat 3 hari kerja atau lebih');
      break;
    }
    case 'ANTREAN_VALIDASI': {
      const r = p.report;
      const lama = `${p.hariKerja} hari kerja`;
      for (const u of validatorSah(r, k.users)) tambah(u.id, 'NEED_VALIDATION', `Masih menunggu validasi Anda sejak ${lama} (Kadept ${namaDept(u.departmentId)})`);
      const alasan = alasanEskalasi(r, k.users, k.now);
      if (alasan)
        for (const u of aktif.values()) if (u.role === 'PIMPINAN') tambah(u.id, 'NEED_VALIDATION', `Eskalasi: ${ALASAN_ESKALASI_LABEL[alasan]}`);
      break;
    }
    case 'PO_DIBUAT':
      for (const u of aktif.values())
        if (u.canManagePo || u.role === 'PIMPINAN') tambah(u.id, 'PO_CREATED', u.canManagePo ? 'Anda pengelola Purchase Order' : 'Anda Pimpinan');
      break;
  }
  return [...hasil.values()];
}
