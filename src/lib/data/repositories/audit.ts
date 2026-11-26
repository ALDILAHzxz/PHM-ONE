import 'server-only';
import { ymd } from '../../format';
import type { AuditLog, Page } from '../../types';
import { db, idBaru } from '../store';
import { halamankan } from './reports';

type Pelaku = { id: string; name: string };

export function catatAudit(
  pelaku: Pelaku,
  action: string,
  entity: string,
  entityId: string,
  isi: { entityName?: string; oldValue?: unknown; newValue?: unknown } = {},
): void {
  db().audit.push({
    id: idBaru('a'), actorId: pelaku.id, actorName: pelaku.name, action, entity, entityId, ...isi, createdAt: new Date().toISOString(),
  });
}

export interface FilterAudit {
  q: string;
  aksi: string[];
  pelaku: string;
  dari: string | null;
  sampai: string | null;
}

export function saringAudit(f: FilterAudit): AuditLog[] {
  const q = f.q.toLowerCase();
  return db()
    .audit.filter((a) => {
      if (f.aksi.length && !f.aksi.includes(a.action)) return false;
      if (f.pelaku && a.actorId !== f.pelaku) return false;
      const t = ymd(a.createdAt);
      if (f.dari && t < f.dari) return false;
      if (f.sampai && t > f.sampai) return false;
      return !q || `${a.actorName} ${a.entity} ${a.entityName ?? ''} ${a.action}`.toLowerCase().includes(q);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export const daftarAudit = (f: FilterAudit, page: number, pageSize: number): Page<AuditLog> => halamankan(saringAudit(f), page, pageSize);

export const jenisAudit = () => [...new Set(db().audit.map((a) => a.action))].sort();

export const auditEntitas = (entity: string, entityId: string) =>
  db().audit.filter((a) => a.entity === entity && a.entityId === entityId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
