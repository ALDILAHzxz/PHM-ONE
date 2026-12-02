import 'server-only';
import { randomBytes } from 'node:crypto';
import { hashSandi } from '../../auth/password';
import { isDemoMode } from '../../env';
import { ymd } from '../../format';
import { penerima } from '../../notifications/recipients';
import type {
  AuditLog, BeeshaSettings, Category, Credential, Department, JarwoReport, Location, Machine, Notification,
  NotificationPreference, PicSubscription, ProblemReport, PurchaseOrder, Reaction, ReportHistory, ReportMedia, Section, User,
} from '../../types';
import { CATEGORIES, DEPARTMENTS, LOCATIONS, MACHINES, SANDI_DEMO, SECTIONS, USERS } from '../seed/master';
import { buatLaporan } from '../seed/reports';
import { buatJarwo, buatPo } from '../seed/lain';
import { tambahDataUji } from '../seed/uji';
import { Redis } from '@upstash/redis';
import { KOLEKSI, type DataMentah, type DataStore, type Koleksi, type Operasi } from './driver';
import { kredensialKv, kvSeparuh, prefiksKv, StoreKv, type KlienRedis } from './kv';
import { StoreMemory } from './memory';

/**
 * Snapshot data untuk satu instance server. Hanya boleh diakses oleh
 * repositories dan services. Sumber kebenarannya adalah DataStore (FIX-01).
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
  /** Pratinjau foto yang menunggu ditulis; tidak dimuat ulang (lihat /api/media). */
  thumbs: Map<string, string>;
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

/** Seed deterministik (PRD §7) + data uji tetap (FIX-11). */
export function seedDb(): Db {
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
  tambahDataUji(seed, hariIni, acuan);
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
    thumbs: new Map(),
  };
  let seq = 1;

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
          id: `n-${seq++}`, userId: x.userId, reportId: r.id, type: x.type, reason: x.reason,
          title: judulNotif(x.type, r.reportNumber), body: r.description, readAt: null, createdAt: h.createdAt,
        });
      if (h.action === 'VALIDATED' || h.action === 'REJECTED' || h.action === 'CANCELLED')
        db.audit.push({
          id: `a-${seq++}`, actorId: h.actorId, actorName: h.actorName, action: h.action === 'VALIDATED' ? 'VALIDASI' : h.action === 'REJECTED' ? 'TOLAK' : 'BATALKAN',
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

// --- Serialisasi Db ⇄ koleksi (FIX-01) ---------------------------------------

type Entri = Record<Koleksi, Map<string, string>>;

const json = (v: unknown) => JSON.stringify(v);
const peta = <T>(arr: Iterable<T>, id: (x: T) => string) => new Map([...arr].map((x) => [id(x), json(x)]));
const datar = <T extends { id: string }>(m: Map<string, T[]>) => peta([...m.values()].flat(), (x) => x.id);

export function keEntri(d: Db): Entri {
  return {
    departments: peta(d.departments, (x) => x.id),
    sections: peta(d.sections, (x) => x.id),
    locations: peta(d.locations, (x) => x.id),
    machines: peta(d.machines, (x) => x.id),
    categories: peta(d.categories, (x) => x.id),
    users: peta(d.users, (x) => x.id),
    credentials: peta(d.credentials.values(), (x) => x.userId),
    attempts: new Map([...d.attempts].map(([nik, a]) => [nik, json(a)])),
    reports: peta(d.reports, (x) => x.id),
    history: datar(d.history),
    media: datar(d.media),
    reactions: peta(d.reactions, (x) => `${x.reportId}|${x.userId}`),
    subscriptions: peta(d.subscriptions, (x) => `${x.subscriberId}|${x.picUserId}`),
    jarwo: peta(d.jarwo, (x) => x.id),
    pos: peta(d.pos, (x) => x.id),
    audit: peta(d.audit, (x) => x.id),
    notifPrefs: peta(d.notifPrefs.values(), (x) => x.userId),
    meta: new Map([
      ['settings', json(d.settings)],
      ['overdueChecked', json(d.overdueChecked)],
    ]),
    notifications: peta(d.notifications, (x) => x.id),
  };
}

const keMentah = (e: Entri): DataMentah => Object.fromEntries(KOLEKSI.map((k) => [k, Object.fromEntries(e[k])])) as DataMentah;

function nilai<T>(rec: Record<string, string>): T[] {
  return Object.values(rec).map((v) => JSON.parse(v) as T);
}

const urutWaktu = <T extends { id: string }>(waktu: (x: T) => string) => (a: T, b: T) => waktu(a).localeCompare(waktu(b)) || a.id.localeCompare(b.id);
const urutNama = <T extends { name: string }>(a: T, b: T) => a.name.localeCompare(b.name, 'id');

export function dariMentah(m: DataMentah): Db {
  const reports = nilai<ProblemReport>(m.reports).sort(urutWaktu((x) => x.reportedAt));
  const meta = (k: string) => (m.meta[k] === undefined ? undefined : JSON.parse(m.meta[k]));
  return {
    departments: nilai<Department>(m.departments).sort(urutNama),
    sections: nilai<Section>(m.sections).sort(urutNama),
    locations: nilai<Location>(m.locations).sort(urutNama),
    machines: nilai<Machine>(m.machines).sort(urutNama),
    categories: nilai<Category>(m.categories).sort(urutNama),
    users: nilai<User>(m.users).sort((a, b) => a.nik.localeCompare(b.nik)),
    credentials: new Map(nilai<Credential>(m.credentials).map((c) => [c.userId, c])),
    attempts: new Map(Object.entries(m.attempts).map(([nik, v]) => [nik, JSON.parse(v)])),
    reports,
    reportIndex: new Map(reports.map((r) => [r.id, r])),
    history: kelompok(nilai<ReportHistory>(m.history).sort(urutWaktu((x) => x.createdAt))),
    media: kelompok(nilai<ReportMedia>(m.media).sort(urutWaktu((x) => x.uploadedAt))),
    reactions: nilai<Reaction>(m.reactions),
    subscriptions: nilai<PicSubscription>(m.subscriptions),
    jarwo: nilai<JarwoReport>(m.jarwo).sort(urutWaktu((x) => x.receivedAt)),
    notifications: nilai<Notification>(m.notifications).sort(urutWaktu((x) => x.createdAt)),
    notifPrefs: new Map(nilai<NotificationPreference>(m.notifPrefs).map((p) => [p.userId, p])),
    overdueChecked: meta('overdueChecked') ?? null,
    pos: nilai<PurchaseOrder>(m.pos).sort(urutWaktu((x) => x.createdAt)),
    audit: nilai<AuditLog>(m.audit).sort(urutWaktu((x) => x.createdAt)),
    settings: meta('settings') ?? { webhookUrl: '', groupTarget: '', baseUrl: '', kritisH2Jarwo: false },
    thumbs: new Map(),
  };
}

/** Operasi tulis = selisih per entitas antara isi sekarang dan yang terakhir tersimpan. */
export function selisih(asli: Entri, kini: Entri): Operasi[] {
  const ops: Operasi[] = [];
  for (const k of KOLEKSI) {
    for (const [id, v] of kini[k]) if (asli[k].get(id) !== v) ops.push({ koleksi: k, id, nilai: v });
    for (const id of asli[k].keys()) if (!kini[k].has(id)) ops.push({ koleksi: k, id, nilai: null });
  }
  return ops;
}

// --- Instance: snapshot + revisi -------------------------------------------------

export const VERSI_SEED = 'dpr-mpr-2026-12-01';

/**
 * Snapshot milik satu instance server. Setiap permintaan memeriksa revisi di
 * DataStore (1 perintah) dan memuat ulang bila instance lain sudah menulis.
 */
export class Instans {
  db: Db | null = null;
  private asli: Entri | null = null;
  private rev = -1;
  private muat: Promise<void> | null = null;
  private antre: Promise<unknown> = Promise.resolve();

  constructor(readonly store: DataStore, private seed: () => Db = seedDb) {}

  async pastikan(): Promise<Db> {
    // Satu pemuatan bersamaan per instance.
    this.muat ??= this.sinkron().finally(() => (this.muat = null));
    await this.muat;
    return this.db!;
  }

  private async sinkron() {
    let rev = await this.store.bacaRev();
    // Versi seed hanya diperiksa saat instance pertama kali memuat (hemat perintah).
    if (rev === 0 || (!this.db && (await this.store.versiSeed()) === null)) rev = await this.isiSeedSekali();
    if (this.db && rev === this.rev) return;
    const { rev: r, data } = await this.store.bacaSemua();
    this.pasang(dariMentah(data), r);
  }

  private pasang(d: Db, rev: number) {
    this.db = d;
    this.asli = keEntri(d);
    this.rev = rev;
  }

  private async isiSeedSekali(): Promise<number> {
    if (await this.store.kunci('seed', 60)) {
      try {
        if ((await this.store.versiSeed()) === null) return await this.store.isiUlang(keMentah(keEntri(this.seed())), VERSI_SEED);
      } finally {
        await this.store.lepas('seed');
      }
    } else {
      // Instance lain sedang mengisi seed: tunggu sampai selesai.
      for (let i = 0; i < 40 && (await this.store.versiSeed()) === null; i++) await new Promise((r) => setTimeout(r, 250));
    }
    return this.store.bacaRev();
  }

  /** Tulis semua perubahan pada snapshot. Mengembalikan jumlah entitas yang berubah. */
  async simpan(): Promise<number> {
    if (!this.db || !this.asli) return 0;
    const kini = keEntri(this.db);
    const ops = selisih(this.asli, kini);
    for (const [id, v] of this.db.thumbs) ops.push({ koleksi: 'thumbs', id, nilai: v });
    if (ops.length === 0) return 0;
    try {
      const rev = await this.store.tulis(ops);
      this.asli = kini;
      this.db.thumbs.clear();
      // Bila instance lain menulis di sela-sela, muat ulang pada permintaan berikutnya.
      this.rev = rev === this.rev + 1 ? rev : -1;
      return ops.length;
    } catch (e) {
      await this.buang();
      throw e;
    }
  }

  /**
   * Snapshot dianggap usang (mis. aksi gagal di tengah jalan) lalu dimuat ulang
   * dari DataStore, sehingga perubahan setengah jadi hilang. Snapshot lama tetap
   * terpasang sampai yang baru siap, agar permintaan lain tidak terputus.
   */
  async buang() {
    this.rev = -1;
    await this.pastikan().catch(() => undefined);
  }

  /**
   * Jalankan aksi tulis secara berurutan di instance ini: sinkron → ubah →
   * simpan. Bila aksi gagal, perubahan setengah jadi dibuang.
   */
  tulis<T>(fn: () => T | Promise<T>): Promise<T> {
    const jalan = this.antre.then(async () => {
      await this.pastikan();
      try {
        const hasil = await fn();
        await this.simpan();
        return hasil;
      } catch (e) {
        await this.buang();
        throw e;
      }
    });
    this.antre = jalan.catch(() => undefined);
    return jalan;
  }

  /** FIX-11: kembalikan semua data ke seed. */
  async reset(): Promise<void> {
    const d = this.seed();
    const rev = await this.store.isiUlang(keMentah(keEntri(d)), `${VERSI_SEED}@${Date.now()}`);
    this.pasang(d, rev);
  }
}

// --- Instance global proses ini --------------------------------------------------

/** Driver yang diminta eksplisit. `PHM_STORE` dipertahankan sebagai nama lama. */
export function driverDiminta(): 'kv' | 'memory' | null {
  const v = (process.env.STORAGE_DRIVER || process.env.PHM_STORE || '').trim().toLowerCase();
  return v === 'kv' || v === 'memory' ? v : null;
}

/** Production & preview wajib memakai penyimpanan bersama. */
export const wajibKv = () => process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview';

export class GalatPenyimpanan extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = 'GalatPenyimpanan';
  }
}

function galatKvHilang(): GalatPenyimpanan {
  const separuh = kvSeparuh();
  return new GalatPenyimpanan(
    'Penyimpanan belum dikonfigurasi: set KV_REST_API_URL dan KV_REST_API_TOKEN ' +
      '(atau UPSTASH_REDIS_REST_URL dan UPSTASH_REDIS_REST_TOKEN) di Vercel, lalu redeploy. ' +
      (separuh.length ? `Terdeteksi setengah terisi: ${separuh.join('; ')}. ` : '') +
      'Untuk sengaja memakai memori, set STORAGE_DRIVER=memory.',
  );
}

let sudahMemperingatkan = false;

/**
 * Aturan (perintah §2.4, direvisi untuk satu database Upstash paket Free):
 *
 * - `STORAGE_DRIVER=memory` → selalu memori, termasuk di production. Ini satu-
 *   satunya jalan keluar yang eksplisit.
 * - `STORAGE_DRIVER=kv` → wajib KV; melempar error bila kredensialnya kosong.
 * - Tanpa `STORAGE_DRIVER`: production/preview **wajib** KV dan melempar error
 *   bila kosong; di luar itu (lokal, `vercel dev`, uji otomatis) memakai memori
 *   **walaupun `.env.local` memuat variabel KV**, supaya pekerjaan sehari-hari
 *   tidak pernah menyentuh database yang dipakai production.
 */
function pilihStore(): DataStore {
  const diminta = driverDiminta();
  if (diminta === 'memory') {
    if (wajibKv()) console.warn('[penyimpanan] STORAGE_DRIVER=memory di production/preview: data tidak dibagi antar instance.');
    return new StoreMemory();
  }

  const k = kredensialKv();
  if (diminta === 'kv' || wajibKv()) {
    if (!k) throw galatKvHilang();
    return new StoreKv(klienRedis(k), prefiksKv());
  }

  if (!sudahMemperingatkan) {
    sudahMemperingatkan = true;
    console.warn(
      k
        ? `[penyimpanan] Driver memori (bawaan di luar production/preview). Variabel KV terdeteksi lewat ${k.dari} tetapi sengaja tidak dipakai; set STORAGE_DRIVER=kv bila memang ingin memakainya.`
        : '[penyimpanan] Driver memori: data hilang saat proses berhenti dan tidak dibagi antar instance.',
    );
  }
  return new StoreMemory();
}

const klienRedis = (k: { url: string; token: string }) =>
  new Redis({ url: k.url, token: k.token, automaticDeserialization: false, enableTelemetry: false }) as unknown as KlienRedis;

// globalThis: satu salinan walau modul dimuat ulang oleh HMR atau bundle berbeda.
const g = globalThis as typeof globalThis & { __phmInstans?: Instans };
export const instans = () => (g.__phmInstans ??= new Instans(pilihStore()));

/** Diagnosis untuk /api/health/storage. Tidak pernah memuat URL atau token. */
export function diagnosaPenyimpanan(): { driver: 'memory' | 'kv'; diminta: string | null; env: string | null; prefiks: string | null } {
  const s = instans().store;
  const k = kredensialKv();
  return {
    driver: s.jenis,
    diminta: driverDiminta(),
    env: k?.dari ?? null,
    prefiks: s instanceof StoreKv ? s.awalan : null,
  };
}

/** Dipanggil sekali di awal setiap permintaan (lewat getUser / route handler). */
export const pastikanDb = () => instans().pastikan();

/** Snapshot sinkron. Wajib didahului `pastikanDb()` pada permintaan yang sama. */
export function db(): Db {
  const d = instans().db;
  if (!d) throw new Error('Data belum dimuat: panggil pastikanDb() lebih dulu.');
  return d;
}

export const tulisDb = <T>(fn: () => T | Promise<T>) => instans().tulis(fn);

/** FIX-01 AC-3: produksi/preview tanpa penyimpanan bersama. */
export const penyimpananBersamaHilang = () =>
  (process.env.VERCEL_ENV === 'production' || process.env.VERCEL_ENV === 'preview') && instans().store.jenis !== 'kv';

let urut = 0;
/** Id unik lintas instance; terurut menurut waktu di dalam satu instance. */
export function idBaru(awalan: string): string {
  return `${awalan}-${Date.now().toString(36)}${(urut++ % 1296).toString(36).padStart(2, '0')}${randomBytes(3).toString('hex')}`;
}
