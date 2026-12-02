import 'server-only';
import { assertCan, dalamLingkup } from '../auth/permissions';
import { catatAudit } from '../data/repositories/audit';
import { beritahu } from '../data/repositories/notifications';
import { hariIni } from '../data/repositories/reports';
import { db, idBaru, instans } from '../data/store';
import { PO_TRANSISI, type PoInput, type PoUbah } from '../po/validation';
import { konflik, tidakDitemukan, tidakSah } from '../server/galat';
import type { PurchaseOrder, SessionUser } from '../types';

function ambil(id: string): PurchaseOrder {
  const p = db().pos.find((x) => x.id === id);
  if (!p) throw tidakDitemukan('Purchase Order');
  return p;
}

/** Sama seperti nomor DPR: counter atomik, nilai awal dari nomor terbesar yang sudah ada. */
async function nomorPo(): Promise<string> {
  const tahun = hariIni().slice(0, 4);
  const awalan = `PO-PHM-${tahun}-`;
  const maks = db().pos.reduce((n, p) => (p.poNumber.startsWith(awalan) ? Math.max(n, Number(p.poNumber.slice(awalan.length)) || 0) : n), 0);
  return awalan + String(await instans().store.nomorUrut(`po:${tahun}`, maks)).padStart(4, '0');
}

/** DPR yang ditautkan harus ada dan dalam ruang lingkup pengguna. */
function periksaTautan(u: SessionUser, ids: string[], lama: string[] = []): void {
  for (const id of ids) {
    const r = db().reportIndex.get(id);
    if (!r || (!lama.includes(id) && !dalamLingkup(u, r))) throw tidakSah('DPR yang ditautkan tidak ditemukan dalam ruang lingkup Anda.');
  }
}

export async function buatPo(u: SessionUser, i: PoInput): Promise<{ id: string; poNumber: string }> {
  assertCan(u, 'po.manage');
  periksaTautan(u, i.linkedReportIds);
  const { terbitkan, ...isi } = i;
  const po: PurchaseOrder = {
    ...isi,
    id: idBaru('po'),
    poNumber: await nomorPo(),
    notes: isi.notes || undefined,
    linkedReportIds: [...new Set(isi.linkedReportIds)],
    status: terbitkan ? 'DIKIRIM' : 'DRAFT',
    createdById: u.id,
    createdAt: new Date().toISOString(),
  };
  db().pos.push(po);
  catatAudit(u, 'BUAT_PO', 'PurchaseOrder', po.id, { entityName: po.poNumber, newValue: po.status });
  if (terbitkan) beritahu({ jenis: 'PO_DIBUAT', po, actorId: u.id });
  return { id: po.id, poNumber: po.poNumber };
}

export function ubahPo(u: SessionUser, i: PoUbah): { id: string; poNumber: string } {
  assertCan(u, 'po.manage');
  const po = ambil(i.id);
  if (po.status !== 'DRAFT') throw konflik('Hanya PO berstatus DRAFT yang bisa diubah.');
  periksaTautan(u, i.linkedReportIds, po.linkedReportIds);
  Object.assign(po, {
    sourceEmail: i.sourceEmail, supplierOrCustomer: i.supplierOrCustomer, items: i.items, dueDate: i.dueDate, notes: i.notes || undefined,
    linkedReportIds: [...new Set(i.linkedReportIds)],
  });
  catatAudit(u, 'UBAH_PO', 'PurchaseOrder', po.id, { entityName: po.poNumber });
  if (i.terbitkan) statusPo(u, po.id, 'DIKIRIM');
  return { id: po.id, poNumber: po.poNumber };
}

export function statusPo(u: SessionUser, id: string, ke: PurchaseOrder['status']): void {
  assertCan(u, 'po.manage');
  const po = ambil(id);
  if (!PO_TRANSISI[po.status].includes(ke)) throw konflik('Status PO sudah berubah. Muat ulang halaman, lalu coba lagi.');
  const lama = po.status;
  po.status = ke;
  catatAudit(u, 'STATUS_PO', 'PurchaseOrder', po.id, { entityName: po.poNumber, oldValue: lama, newValue: ke });
  if (lama === 'DRAFT' && ke === 'DIKIRIM') beritahu({ jenis: 'PO_DIBUAT', po, actorId: u.id });
}
