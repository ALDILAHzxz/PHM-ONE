import 'server-only';
import { bisaBaca, can } from '../../auth/permissions';
import { penerima, WAJIB, type Peristiwa } from '../../notifications/recipients';
import { hariKerjaBerlalu, isOverdue, tingkatEskalasiOverdue } from '../../report/status';
import { ESKALASI_OVERDUE } from '../../constants';
import type { Notification, Page, SessionUser } from '../../types';
import { db, idBaru, instans, judulNotif, tulisDb } from '../store';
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
 * dilakukan sekali per hari oleh permintaan pertama setelah 07.00 WIB. Kunci
 * mencegah dua instance mengirim notifikasi yang sama.
 */
export async function cekOverdueHarian(): Promise<void> {
  const today = hariIni();
  const tujuh = new Date(`${today}T07:00:00+07:00`);
  if (db().overdueChecked === today || Date.now() < tujuh.getTime()) return;
  if (!(await instans().store.kunci(`overdue:${today}`, 300))) return;
  await tulisDb(() => {
    const d = db();
    if (d.overdueChecked === today) return;
    d.overdueChecked = today;
    for (const r of d.reports) {
      if (r.archived) continue;
      // Hanya yang baru lewat target, agar antrean lama tidak membanjiri
      // pengguna — kecuali pada hari ambang eskalasi terlampaui (ALR-04),
      // yang sengaja dikabarkan satu kali lagi ke tingkat berikutnya.
      if (isOverdue(r, today)) {
        const n = hariKerjaBerlalu(r.dueDate!, today);
        const baruLewat = r.dueDate! >= geser(today, -2);
        const naikTingkat = n === ESKALASI_OVERDUE.kadept || n === ESKALASI_OVERDUE.pimpinan;
        if (baruLewat || naikTingkat) beritahu({ jenis: 'OVERDUE', report: r, tingkat: tingkatEskalasiOverdue(r, today) }, tujuh);
      }
      // ALR-05: antrean validasi diingatkan setiap hari selama menggantung,
      // supaya laporan tidak diam berhari-hari tanpa ada yang tahu.
      if (r.status === 'PENDING_VALIDATION' && r.submittedForValidationAt) {
        const tunggu = hariKerjaBerlalu(r.submittedForValidationAt, tujuh);
        if (tunggu >= 1) beritahu({ jenis: 'ANTREAN_VALIDASI', report: r, hariKerja: tunggu }, tujuh);
      }
    }
  });
}

const geser = (t: string, n: number) => new Date(Date.parse(`${t}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

function href(u: SessionUser, n: Notification): string | null {
  if (n.poId) return can(u, 'po.view') ? `/purchasing/po/${n.poId}?from=/notifikasi` : null;
  const r = n.reportId ? db().reportIndex.get(n.reportId) : undefined;
  // ALR-01: notifikasi yang diterima harus selalu bisa dibuka penerimanya.
  return r && bisaBaca(u, r) ? `/reports/${r.id}?from=/notifikasi` : null;
}

export function daftarNotifikasi(u: SessionUser, page = 1, pageSize = 20): Page<BarisNotif> & { belumDibaca: number } {
  const milik = db()
    .notifications.filter((n) => n.userId === u.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const h = halamankan(milik, page, pageSize);
  return { ...h, items: h.items.map((n) => ({ ...n, href: href(u, n) })), belumDibaca: milik.filter((n) => !n.readAt).length };
}

export function jumlahBelumDibaca(u: SessionUser): number {
  return db().notifications.reduce((n, x) => n + (x.userId === u.id && !x.readAt ? 1 : 0), 0);
}

/**
 * Idempoten: menandai yang belum dibaca, lalu mengembalikan status terbaru dari
 * server agar klien tidak menebak (FIX-09).
 */
export function tandaiDibaca(u: SessionUser, id?: string): { dibaca: { id: string; readAt: string }[]; belumDibaca: number } {
  const now = new Date().toISOString();
  const milik = db().notifications.filter((n) => n.userId === u.id);
  for (const n of milik) if (!n.readAt && (!id || n.id === id)) n.readAt = now;
  return {
    dibaca: milik.filter((n) => n.readAt && (!id || n.id === id)).map((n) => ({ id: n.id, readAt: n.readAt! })),
    belumDibaca: milik.filter((n) => !n.readAt).length,
  };
}

export function preferensi(u: SessionUser): Notification['type'][] {
  return db().notifPrefs.get(u.id)?.disabled ?? [];
}

export function simpanPreferensi(u: SessionUser, disabled: Notification['type'][]): void {
  db().notifPrefs.set(u.id, { userId: u.id, disabled: disabled.filter((t) => !WAJIB.includes(t)) });
}
