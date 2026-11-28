import 'server-only';
import { dalamLingkup, can } from '../../auth/permissions';
import { penerima, WAJIB, type Peristiwa } from '../../notifications/recipients';
import { isOverdue } from '../../report/status';
import type { Notification, Page, SessionUser } from '../../types';
import { db, idBaru, judulNotif } from '../store';
import { halamankan, hariIni } from './reports';

export interface BarisNotif extends Notification {
  /** `null` bila detailnya di luar ruang lingkup penerima. */
  href: string | null;
}

/** Catat notifikasi untuk penerima yang dihitung recipients.ts. */
export function beritahu(p: Peristiwa, now = new Date()): void {
  const d = db();
  const nomor = p.jenis === 'PO_DIBUAT' ? p.po.poNumber : p.report.reportNumber;
  const isi = p.jenis === 'PO_DIBUAT' ? `${p.po.supplierOrCustomer} · ${p.po.items.length} item` : p.report.description;
  for (const x of penerima(p, { users: d.users, departments: d.departments, subscriptions: d.subscriptions, now })) {
    if (!WAJIB.includes(x.type) && d.notifPrefs.get(x.userId)?.disabled.includes(x.type)) continue;
    d.notifications.push({
      id: idBaru('n'),
      userId: x.userId,
      reportId: p.jenis === 'PO_DIBUAT' ? undefined : p.report.id,
      poId: p.jenis === 'PO_DIBUAT' ? p.po.id : undefined,
      type: x.type,
      reason: x.reason,
      title: judulNotif(x.type, nomor),
      body: isi,
      readAt: null,
      createdAt: now.toISOString(),
    });
  }
}

/**
 * Overdue harian 07.00. Prototipe tidak punya penjadwal, jadi pengecekan
 * dilakukan sekali per hari saat ada pengguna yang membuka notifikasi.
 */
function cekOverdue(): void {
  const d = db();
  const today = hariIni();
  const tujuh = new Date(`${today}T07:00:00+07:00`);
  if (d.overdueChecked === today || Date.now() < tujuh.getTime()) return;
  d.overdueChecked = today;
  // Hanya yang baru lewat target, agar antrean lama tidak membanjiri pengguna.
  for (const r of d.reports) if (!r.archived && isOverdue(r, today) && r.dueDate! >= geser(today, -2)) beritahu({ jenis: 'OVERDUE', report: r }, tujuh);
}

const geser = (t: string, n: number) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function href(u: SessionUser, n: Notification): string | null {
  if (n.poId) return can(u, 'po.view') ? `/purchasing/po/${n.poId}?from=/notifikasi` : null;
  const r = n.reportId ? db().reportIndex.get(n.reportId) : undefined;
  return r && dalamLingkup(u, r) ? `/reports/${r.id}?from=/notifikasi` : null;
}

export function daftarNotifikasi(u: SessionUser, page = 1, pageSize = 20): Page<BarisNotif> & { belumDibaca: number } {
  cekOverdue();
  const milik = db()
    .notifications.filter((n) => n.userId === u.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const h = halamankan(milik, page, pageSize);
  return { ...h, items: h.items.map((n) => ({ ...n, href: href(u, n) })), belumDibaca: milik.filter((n) => !n.readAt).length };
}

export function jumlahBelumDibaca(u: SessionUser): number {
  cekOverdue();
  return db().notifications.reduce((n, x) => n + (x.userId === u.id && !x.readAt ? 1 : 0), 0);
}

export function tandaiDibaca(u: SessionUser, id?: string): void {
  const now = new Date().toISOString();
  for (const n of db().notifications) if (n.userId === u.id && !n.readAt && (!id || n.id === id)) n.readAt = now;
}

export function preferensi(u: SessionUser): Notification['type'][] {
  return db().notifPrefs.get(u.id)?.disabled ?? [];
}

export function simpanPreferensi(u: SessionUser, disabled: Notification['type'][]): void {
  db().notifPrefs.set(u.id, { userId: u.id, disabled: disabled.filter((t) => !WAJIB.includes(t)) });
}
