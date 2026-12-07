import 'server-only';
import { assertCan, ForbiddenError } from '../auth/permissions';
import { catatAudit } from '../data/repositories/audit';
import { cariLaporan } from '../data/repositories/reports';
import { db, instans } from '../data/store';
import { tidakDitemukan } from '../server/galat';
import type { BeeshaSettings, SessionUser } from '../types';

/** DPR-DET-05: satu apresiasi per pengguna per laporan COMPLETED. */
export function apresiasi(u: SessionUser, id: string): { aktif: boolean } {
  const r = cariLaporan(id);
  if (!r) throw tidakDitemukan('Laporan');
  assertCan(u, 'reaction.toggle', { report: r });
  const d = db();
  const i = d.reactions.findIndex((x) => x.reportId === r.id && x.userId === u.id);
  if (i >= 0) d.reactions.splice(i, 1);
  else d.reactions.push({ reportId: r.id, userId: u.id, createdAt: new Date().toISOString() });
  return { aktif: i < 0 };
}

export function langganan(u: SessionUser, id: string, picUserId: string): { aktif: boolean } {
  const r = cariLaporan(id);
  if (!r) throw tidakDitemukan('Laporan');
  assertCan(u, 'subscription.toggle', { report: r });
  if (picUserId === u.id) throw new ForbiddenError('Anda tidak bisa subscribe diri sendiri.');
  if (!r.picUserIds.includes(picUserId)) throw tidakDitemukan('PIC');
  const d = db();
  const i = d.subscriptions.findIndex((x) => x.subscriberId === u.id && x.picUserId === picUserId);
  if (i >= 0) d.subscriptions.splice(i, 1);
  else d.subscriptions.push({ subscriberId: u.id, picUserId });
  return { aktif: i < 0 };
}

/** FIX-11: kembalikan semua data ke seed. Dicatat di audit setelah reset. */
export async function resetDataDemo(u: SessionUser): Promise<void> {
  assertCan(u, 'admin.access');
  await instans().reset();
  catatAudit(u, 'RESET_DATA_DEMO', 'Pengaturan', 'data', { entityName: 'Seluruh data demo' });
}

/** ADM-04: simulasi. Tidak ada permintaan jaringan yang dikirim. */
export function simpanPengaturan(u: SessionUser, i: BeeshaSettings): void {
  assertCan(u, 'admin.access');
  const lama = { ...db().settings };
  db().settings = i;
  catatAudit(u, 'UBAH_PENGATURAN', 'Pengaturan', 'beesha', { entityName: 'Bheesa', oldValue: lama, newValue: i });
}

export function ujiPengaturan(u: SessionUser, i: BeeshaSettings): { ok: boolean; pesan: string } {
  assertCan(u, 'admin.access');
  catatAudit(u, 'UJI_SAMBUNGAN', 'Pengaturan', 'beesha', { entityName: 'Bheesa (simulasi)' });
  if (!i.webhookUrl) return { ok: false, pesan: 'Simulasi: URL webhook masih kosong.' };
  if (!i.groupTarget) return { ok: false, pesan: 'Simulasi: target grup masih kosong.' };
  return { ok: true, pesan: `Simulasi berhasil: pesan tes untuk "${i.groupTarget}" akan dikirim. Tidak ada pesan sungguhan yang dikirim.` };
}
