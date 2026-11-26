import type {
  Dampak,
  JenisLaporan,
  MediaKind,
  Notification,
  Priority,
  PurchaseOrder,
  ReportHistory,
  ReportStatus,
  Role,
} from './types';

export const ROLE_LABEL: Record<Role, string> = {
  KARYAWAN: 'Karyawan / Operator',
  LEADER: 'Leader',
  KADEPT: 'Kepala Departemen',
  PIMPINAN: 'Pimpinan / Manajemen',
  ADMIN: 'Administrator',
};

export const ROLES = Object.keys(ROLE_LABEL) as Role[];

export const STATUS_LABEL: Record<ReportStatus, string> = {
  OPEN: 'OPEN',
  ON_PROGRESS: 'ON PROGRESS',
  WAITING: 'WAITING',
  PENDING_VALIDATION: 'MENUNGGU VALIDASI',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
};

export const STATUSES = Object.keys(STATUS_LABEL) as ReportStatus[];

export const PRIORITIES: Priority[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export const JENIS_LABEL: Record<JenisLaporan, string> = {
  MASALAH: 'Masalah',
  IMPROVEMENT: 'Improvement',
};

export const DAMPAK_LABEL: Record<Dampak, string> = {
  QUALITY: 'Quality',
  COST: 'Cost',
  DELIVERY: 'Delivery',
  PRODUCTIVITY: 'Productivity',
  SAFETY: 'Safety',
  LINGKUNGAN: 'Lingkungan',
};

export const DAMPAKS = Object.keys(DAMPAK_LABEL) as Dampak[];

export const MEDIA_LABEL: Record<MediaKind, string> = {
  FOTO_BEFORE: 'Foto Before',
  FOTO_AFTER: 'Foto After',
  VIDEO_BEFORE: 'Video Before',
  VIDEO_AFTER: 'Video After',
};

export const HISTORY_LABEL: Record<ReportHistory['action'], string> = {
  CREATED: 'CREATED',
  UPDATED: 'UPDATED',
  STATUS_CHANGED: 'STATUS CHANGED',
  SUBMITTED_FOR_VALIDATION: 'SUBMITTED FOR VALIDATION',
  VALIDATED: 'VALIDATED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  ARCHIVED: 'ARCHIVED',
  MEDIA_ADDED: 'MEDIA ADDED',
};

export const NOTIF_LABEL: Record<Notification['type'], string> = {
  NEW_REPORT_FOR_DEPT: 'Laporan baru untuk departemen saya',
  ASSIGNED_AS_PIC: 'Ditugaskan sebagai PIC',
  STATUS_CHANGED: 'Status berubah pada laporan saya',
  NEED_VALIDATION: 'Menunggu validasi saya',
  VALIDATED: 'Laporan divalidasi',
  REJECTED: 'Laporan ditolak',
  OVERDUE: 'Laporan overdue',
  SUBSCRIBED_PIC_UPDATE: 'Status berubah pada PIC yang saya subscribe',
  PO_CREATED: 'Purchase Order dibuat',
};

export const PO_STATUS_LABEL: Record<PurchaseOrder['status'], string> = {
  DRAFT: 'DRAFT',
  DIKIRIM: 'DIKIRIM',
  DIKONFIRMASI: 'DIKONFIRMASI',
  SELESAI: 'SELESAI',
  DIBATALKAN: 'DIBATALKAN',
};

export const PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_PAGE_SIZE = 20;

export const MAX_FOTO = 5;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SEC = 60;
export const CHUNK_BYTES = 5 * 1024 * 1024;
export const VIDEO_MIME = ['video/mp4', 'video/quicktime', 'video/webm'];

export const APP_VERSION = '0.9.0';
