import 'server-only';
import { randomBytes } from 'node:crypto';
import { hashSandi } from '../auth/password';
import { isDemoMode } from '../env';
import { ymd } from '../format';
import { penerima } from '../notifications/recipients';
import type {
  AuditLog, BeeshaSettings, Category, Credential, Department, JarwoReport, Location, Machine, Notification,
  NotificationPreference, PicSubscription, ProblemReport, PurchaseOrder, Reaction, ReportHistory, ReportMedia, Section, User,
} from '../types';
import { CATEGORIES, DEPARTMENTS, LOCATIONS, MACHINES, SANDI_DEMO, SECTIONS, USERS } from './seed/master';
import { buatLaporan } from './seed/reports';
import { buatJarwo, buatPo } from './seed/lain';

/**
 * Penyimpanan dummy di memori proses server. Hanya boleh diakses oleh
 * repositories dan services. Data kembali ke seed saat server dimulai ulang.
 */
export interface Db {
  departments: Department[];
  sections: Section[];
  locations: Location[];
  machines: Machine[];
  categories: Category[];
  users: User[];
  credentials: Map<string, Credential>;
  /** Percobaan masuk untuk NIK yang tidak dikenal, agar pesannya sama. */
  attempts: Map<string, { count: number; lockedUntil: string | null }>;
  reports: ProblemReport[];
  reportIndex: Map<string, ProblemReport>;
  history: Map<string, ReportHistory[]>;
  media: Map<string, ReportMedia[]>;
  reactions: Reaction[];
  subscriptions: PicSubscription[];
  jarwo: JarwoReport[];
  notifications: Notification[];
  notifPrefs: Map<string, NotificationPreference>;
  overdueChecked: string | null;
  pos: PurchaseOrder[];
  audit: AuditLog[];
  settings: BeeshaSettings;
  seq: number;
}

const salin = <T>(v: T): T => structuredClone(v);

function kelompok<T extends { reportId: string }>(arr: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of arr) {
    const a = m.get(x.reportId);
    if (a) a.push(x);
    else m.set(x.reportId, [x]);
  }
  return m;
}

function buat(): Db {
  const now = new Date();
  const hariIni = process.env.SEED_TODAY || ymd(now);
  const acuan = process.env.SEED_TODAY ? new Date(`${hariIni}T17:00:00+07:00`) : now;
  const users = salin(USERS);

  // Mode demo: kata sandi demo & tanpa wajib ganti. Selain itu: sandi awal dari
  // SEED_PASSWORD, atau acak (akun bawaan tidak bisa dipakai masuk sama sekali).
  const demo = isDemoMode();
  const sandi = demo ? SANDI_DEMO : process.env.SEED_PASSWORD || randomBytes(24).toString('hex');
  const kred = hashSandi(sandi);
  const credentials = new Map<string, Credential>();
  for (const u of users) {
    u.mustChangePassword = true;
    credentials.set(u.id, { userId: u.id, ...kred, failedCount: 0, lockedUntil: null, sessionVersion: 1 });
  }

  const seed = buatLaporan(hariIni, acuan);
  const jarwo = buatJarwo(hariIni, seed.reports);
  const pembuatPo = users.find((u) => u.canManagePo)!;
  const pos = buatPo(hariIni, seed.reports, pembuatPo.id);

  const db: Db = {
    departments: salin(DEPARTMENTS),
    sections: salin(SECTIONS),
    locations: salin(LOCATIONS),
    machines: salin(MACHINES),
    categories: salin(CATEGORIES),
    users,
    credentials,
    attempts: new Map(),
    reports: seed.reports,
    reportIndex: new Map(seed.reports.map((r) => [r.id, r])),
    history: kelompok(seed.history),
    media: kelompok(seed.media),
    reactions: seed.reactions,
    subscriptions: [{ subscriberId: 'u-ldr-002', picUserId: 'u-kry-001' }],
    jarwo,
    notifications: [],
    notifPrefs: new Map(),
    overdueChecked: null,
    pos,
    audit: [],
    settings: { webhookUrl: '', groupTarget: 'Grup Produksi (simulasi)', baseUrl: 'http://localhost:3000', kritisH2Jarwo: true },
    seq: 1,
  };

  // Notifikasi awal untuk kejadian 4 hari terakhir, memakai aturan yang sama.
  const ambang = acuan.getTime() - 4 * 86_400_000;
  const k = { users, departments: db.departments, subscriptions: db.subscriptions, now: acuan };
  for (const r of seed.reports) {
    for (const h of db.history.get(r.id) ?? []) {
      if (Date.parse(h.createdAt) < ambang) continue;
      const p =
        h.action === 'CREATED' ? ({ jenis: 'LAPORAN_BARU' } as const)
        : h.action === 'SUBMITTED_FOR_VALIDATION' && r.status === 'PENDING_VALIDATION' ? ({ jenis: 'AJUKAN_SELESAI' } as const)
        : h.action === 'VALIDATED' ? ({ jenis: 'DIVALIDASI' } as const)
        : h.action === 'REJECTED' ? ({ jenis: 'DITOLAK' } as const)
        : h.action === 'STATUS_CHANGED' ? ({ jenis: 'STATUS_BERUBAH' } as const)
        : null;
      if (!p) continue;
      for (const x of penerima({ ...p, report: r, actorId: h.actorId }, k))
        db.notifications.push({
          id: `n-${db.seq++}`, userId: x.userId, reportId: r.id, type: x.type, reason: x.reason,
          title: judulNotif(x.type, r.reportNumber), body: r.description, readAt: null, createdAt: h.createdAt,
        });
      if (h.action === 'VALIDATED' || h.action === 'REJECTED' || h.action === 'CANCELLED')
        db.audit.push({
          id: `a-${db.seq++}`, actorId: h.actorId, actorName: h.actorName, action: h.action === 'VALIDATED' ? 'VALIDASI' : h.action === 'REJECTED' ? 'TOLAK' : 'BATALKAN',
          entity: 'ProblemReport', entityId: r.id, entityName: r.reportNumber, oldValue: h.fromStatus, newValue: h.toStatus, createdAt: h.createdAt,
        });
    }
  }
  return db;
}

export function judulNotif(type: Notification['type'], nomor: string): string {
  switch (type) {
    case 'NEW_REPORT_FOR_DEPT': return `Problem baru ${nomor}`;
    case 'ASSIGNED_AS_PIC': return `Anda ditunjuk sebagai PIC ${nomor}`;
    case 'STATUS_CHANGED': return `Pembaruan ${nomor}`;
    case 'NEED_VALIDATION': return `${nomor} menunggu validasi`;
    case 'VALIDATED': return `${nomor} divalidasi`;
    case 'REJECTED': return `${nomor} ditolak`;
    case 'OVERDUE': return `${nomor} overdue`;
    case 'SUBSCRIBED_PIC_UPDATE': return `Pembaruan ${nomor}`;
    case 'PO_CREATED': return `${nomor} dibuat`;
  }
}

// globalThis: satu salinan walau modul dimuat ulang oleh HMR atau bundle berbeda.
const g = globalThis as typeof globalThis & { __phmDb?: Db };

export function db(): Db {
  return (g.__phmDb ??= buat());
}

export function idBaru(awalan: string): string {
  return `${awalan}-${Date.now().toString(36)}${(db().seq++).toString(36)}`;
}
