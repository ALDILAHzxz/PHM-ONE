import 'server-only';
import { assertCan } from '../auth/permissions';
import { catatAudit } from '../data/repositories/audit';
import { cariJarwo } from '../data/repositories/jarwo';
import { db } from '../data/store';
import { konflik, tidakDitemukan, tidakSah } from '../server/galat';
import type { SessionUser } from '../types';

/** JRW-03: hanya yang belum dipetakan; Leader/Kadept hanya ke departemennya. */
export function petakan(u: SessionUser, id: string, departmentId: string): void {
  const j = cariJarwo(id);
  if (!j) throw tidakDitemukan('Laporan Jarwo');
  assertCan(u, 'jarwo.map', { jarwo: j, departmentId });
  if (j.departmentId !== null) throw konflik('Laporan Jarwo ini sudah dipetakan.');
  const d = db().departments.find((x) => x.id === departmentId && x.status === 'ACTIVE');
  if (!d) throw tidakSah('Departemen tidak dikenal.');
  j.departmentId = d.id;
  catatAudit(u, 'PETAKAN_JARWO', 'JarwoReport', j.id, { entityName: j.sourceNumber, newValue: d.name });
}
