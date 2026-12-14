// Model data sesuai PRD §7.
export type Role = 'KARYAWAN' | 'LEADER' | 'KADEPT' | 'PIMPINAN' | 'ADMIN';

export type ReportStatus =
  | 'OPEN' | 'ON_PROGRESS' | 'WAITING' | 'PENDING_VALIDATION' | 'COMPLETED' | 'CANCELLED';
export type Priority = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type JenisLaporan = 'MASALAH' | 'IMPROVEMENT';
export type Dampak = 'QUALITY' | 'COST' | 'DELIVERY' | 'PRODUCTIVITY' | 'SAFETY' | 'LINGKUNGAN';
export type VerificationResult = 'VALID' | 'DITOLAK';
export type MediaKind = 'FOTO_BEFORE' | 'FOTO_AFTER' | 'VIDEO_BEFORE' | 'VIDEO_AFTER';
export type Shift = '1' | '2' | '3';

export interface Department { id: string; name: string; status: 'ACTIVE' | 'INACTIVE'; }
export interface Location   { id: string; name: string; departmentId?: string; status: 'ACTIVE' | 'INACTIVE'; } // Line / Area
export interface Machine    { id: string; name: string; locationId: string | null; status: 'ACTIVE' | 'INACTIVE'; }
export interface Category   { id: string; name: string; status: 'ACTIVE' | 'INACTIVE'; }

export interface User {
  id: string;
  nik: string;                 // login, unik
  name: string;
  role: Role;
  departmentId: string;        // ditetapkan Admin, tidak bisa diubah pengguna
  section?: string;
  canManagePo: boolean;
  status: 'ACTIVE' | 'INACTIVE' | 'LOCKED';
  mustChangePassword: boolean;
  // Tur perkenalan (HELP-01). Dua tanda yang berbeda, sengaja dipisah:
  // `ShownAt` = tur pernah dibuka sendiri, `CompletedAt` = pengguna menutupnya
  // lewat Lewati/Selesai. Tur hanya muncul otomatis selama keduanya kosong.
  onboardingShownAt: string | null;
  onboardingCompletedAt: string | null;
}

export interface ProblemReport {
  id: string;
  reportNumber: string;        // DPR-YYYYMM-NNNN
  reportedAt: string;          // ISO, tanggal + jam kejadian
  createdAt: string;
  createdById: string;         // diambil dari sesi
  reportedForId: string | null;// diisi bila Leader/Kadept melapor atas nama anggota tim (R-12)
  departmentId: string;        // department pelapor
  section?: string;
  locationId: string | null;
  machineId: string;           // wajib
  categoryId: string | null;
  /** Keterangan wajib saat kategori "Lainnya" (FRM-03). */
  categoryNote?: string;
  dampak: Dampak[];
  description: string;         // min 10 karakter
  priority: Priority;
  jenis: JenisLaporan;
  dueDate: string | null;      // target selesai
  temporaryAction?: string;
  // --- Konteks lantai produksi (FRM-06). Semua opsional: data lama tidak punya. ---
  shift?: Shift;
  partNumber?: string;
  customerImpact?: string;
  /** Jumlah part NG akibat masalah ini. */
  ngQty?: number;
  /** Lama lini berhenti, dalam menit. */
  downtimeMin?: number;
  lineStopped?: boolean;
  picDepartmentIds: string[];  // min 1
  picUserIds: string[];        // opsional, harus anggota picDepartmentIds
  status: ReportStatus;
  waitingReason?: string;
  rootCause?: string;
  actionDescription?: string;
  /** CAPA (ALR-02): tindakan korektif = menghentikan masalah yang sudah terjadi. */
  correctiveAction?: string;
  /** CAPA (ALR-02): tindakan preventif = mencegah masalah yang sama terulang. */
  preventiveAction?: string;
  completionDate?: string;
  submittedForValidationById?: string;
  submittedForValidationAt?: string;
  verificationResult?: VerificationResult;
  verificationComment?: string;
  verifiedById?: string;       // != createdById, != submittedForValidationById, ∉ picUserIds
  verifiedAt?: string;
  wasRejected: boolean;        // pernah ditolak, untuk badge "Ditolak Kadept"
  cancelReason?: string;
  /**
   * Kapan & oleh siapa (id pengguna) laporan dibatalkan (revisi tahap 2, 4).
   * Tidak ada pada data lama; lihat `waktuBatal()` untuk urutan cadangannya.
   */
  cancelledAt?: string;
  cancelledBy?: string;
  source: 'MANUAL' | 'JARWO';
  sourceId?: string;           // nomor Jarwo
  archived: boolean;
  /**
   * Naik satu setiap kali laporan berubah. Klien mengirimkannya kembali saat
   * menyimpan; bila sudah tidak cocok, perubahan ditolak dengan pesan konflik
   * alih-alih menimpa pekerjaan orang lain. Tidak ada pada data lama, jadi
   * selalu dibaca sebagai `version ?? 0`.
   */
  version?: number;
}

export interface ReportMedia {
  id: string; reportId: string; kind: MediaKind;
  url: string; thumbnailUrl?: string; mimeType: string; sizeBytes: number; durationSec?: number;
  uploadedById: string; uploadedAt: string;
}

export interface ReportHistory {
  id: string; reportId: string; actorId: string; actorName: string; actorRole: Role;
  action: 'CREATED' | 'UPDATED' | 'STATUS_CHANGED' | 'SUBMITTED_FOR_VALIDATION'
        | 'VALIDATED' | 'REJECTED' | 'CANCELLED' | 'ARCHIVED' | 'MEDIA_ADDED';
  fromStatus?: ReportStatus; toStatus?: ReportStatus; note?: string; createdAt: string;
}

export interface Reaction     { reportId: string; userId: string; createdAt: string; } // apresiasi
export interface PicSubscription { subscriberId: string; picUserId: string; }

export interface JarwoReport {
  id: string; sourceNumber: string; receivedAt: string;
  customer: string; partName: string; partNumber?: string; penyebab: string;
  priority: Priority; picName?: string; departmentId: string | null; // null = belum dipetakan
  dueDate: string | null; jarwoStatus: 'TERBUKA' | 'TERTUTUP';
  linkedReportId: string | null;
}

export interface Notification {
  id: string; userId: string; reportId?: string; poId?: string;
  type: 'NEW_REPORT_FOR_DEPT' | 'ASSIGNED_AS_PIC' | 'STATUS_CHANGED' | 'NEED_VALIDATION'
      | 'VALIDATED' | 'REJECTED' | 'OVERDUE' | 'SUBSCRIBED_PIC_UPDATE' | 'PO_CREATED';
  reason: string;              // "Untuk Departemen Produksi (Anda PIC)"
  title: string; body: string; readAt: string | null; createdAt: string;
}

export interface PurchaseOrder {
  id: string; poNumber: string;          // PO-PHM-YYYY-NNNN
  sourceEmail: { from: string; subject: string; receivedAt: string; bodyText: string } | null;
  supplierOrCustomer: string;
  items: { name: string; partNumber?: string; qty: number; unit: string; price?: number }[];
  dueDate: string; notes?: string;
  status: 'DRAFT' | 'DIKIRIM' | 'DIKONFIRMASI' | 'SELESAI' | 'DIBATALKAN';
  createdById: string; createdAt: string;
  linkedReportIds: string[];             // DPR terkait (mis. kategori Material/Delivery)
}

export interface AuditLog {
  id: string; actorId: string; actorName: string; action: string;
  entity: string; entityId: string; entityName?: string;
  oldValue?: unknown; newValue?: unknown; createdAt: string;
}

// --- Catatan internal lapisan dummy (bukan entitas domain PRD §7) ---

/** Section diperlukan ADM-01 (tab Section) dan DPR-FORM-01; PRD §7 belum memuatnya. */
export interface Section { id: string; name: string; departmentId: string; status: 'ACTIVE' | 'INACTIVE'; }

export interface Credential {
  userId: string;
  salt: string;
  hash: string;
  failedCount: number;
  lockedUntil: string | null;
  sessionVersion: number;
}

export interface NotificationPreference { userId: string; disabled: Notification['type'][]; }

export interface BeeshaSettings {
  webhookUrl: string;
  groupTarget: string;
  baseUrl: string;
  kritisH2Jarwo: boolean;
}

/** Pengguna yang sedang masuk, dibaca dari sesi server. */
export type SessionUser = Pick<
  User,
  'id' | 'nik' | 'name' | 'role' | 'departmentId' | 'section' | 'canManagePo' | 'mustChangePassword' | 'onboardingShownAt' | 'onboardingCompletedAt'
>;

export interface Page<T> { items: T[]; total: number; page: number; pageSize: number; }
