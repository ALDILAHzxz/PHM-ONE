import 'server-only';
import { dalamLingkup } from '../../auth/permissions';
import { ymd } from '../../format';
import type { Page, PurchaseOrder, ReportStatus, SessionUser } from '../../types';
import { db } from '../store';
import { halamankan, namaUser } from './reports';

export interface TautanDpr {
  id: string;
  reportNumber: string;
  description: string | null;
  status: ReportStatus;
  boleh: boolean;
}

export interface BarisPo extends PurchaseOrder {
  createdByName: string;
  totalQty: number;
  dpr: TautanDpr[];
}

function baris(u: SessionUser, p: PurchaseOrder): BarisPo {
  return {
    ...p,
    createdByName: namaUser(p.createdById) ?? '–',
    totalQty: p.items.reduce((n, i) => n + i.qty, 0),
    dpr: p.linkedReportIds.flatMap((id) => {
      const r = db().reportIndex.get(id);
      if (!r) return [];
      const boleh = dalamLingkup(u, r);
      return [{ id, reportNumber: r.reportNumber, description: boleh ? r.description : null, status: r.status, boleh }];
    }),
  };
}

export interface FilterPo {
  q: string;
  status: string[];
  dari: string | null;
  sampai: string | null;
}

export function daftarPo(u: SessionUser, f: FilterPo, page: number, pageSize: number): Page<BarisPo> {
  const q = f.q.toLowerCase();
  const arr = db()
    .pos.filter((p) => {
      if (f.status.length && !f.status.includes(p.status)) return false;
      const t = ymd(p.createdAt);
      if (f.dari && t < f.dari) return false;
      if (f.sampai && t > f.sampai) return false;
      return !q || `${p.poNumber} ${p.supplierOrCustomer} ${p.items.map((i) => `${i.name} ${i.partNumber ?? ''}`).join(' ')}`.toLowerCase().includes(q);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const h = halamankan(arr, page, pageSize);
  return { ...h, items: h.items.map((p) => baris(u, p)) };
}

export function cariPo(u: SessionUser, id: string): BarisPo | null {
  const p = db().pos.find((x) => x.id === id || x.poNumber === id);
  return p ? baris(u, p) : null;
}

export const poTerkait = (reportId: string): PurchaseOrder[] => db().pos.filter((p) => p.linkedReportIds.includes(reportId));

/** Pilihan DPR untuk ditautkan, hanya dalam ruang lingkup pengguna. */
export function opsiDpr(u: SessionUser): { value: string; label: string }[] {
  return db()
    .reports.filter((r) => !r.archived && dalamLingkup(u, r))
    .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt))
    .map((r) => ({ value: r.id, label: `${r.reportNumber} · ${r.description.slice(0, 60)}` }));
}
