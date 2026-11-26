import 'server-only';
import { isLintasDepartemen } from '../../auth/permissions';
import type { SumberMpr } from '../../mpr';
import type { JenisLaporan, Priority, ProblemReport, SessionUser } from '../../types';
import { db } from '../store';

export interface FilterMpr {
  dept: string;
  jenis: JenisLaporan | '';
  priority: Priority[];
}

/** Departemen efektif: terkunci bagi role departemen (§4.2 "Lihat MPR"). */
export const deptMpr = (user: SessionUser, dept: string): string => (isLintasDepartemen(user) ? dept : user.departmentId);

/** Laporan departemen (pelapor atau PIC) termasuk arsip, untuk agregat MPR. */
export function cocokMpr(user: SessionUser, f: FilterMpr): (r: ProblemReport) => boolean {
  const dept = deptMpr(user, f.dept);
  return (r) =>
    (!dept || r.departmentId === dept || r.picDepartmentIds.includes(dept)) &&
    (!f.jenis || r.jenis === f.jenis) &&
    (f.priority.length === 0 || f.priority.includes(r.priority));
}

export function sumberMpr(user: SessionUser, f: FilterMpr): SumberMpr {
  const d = db();
  const poin = new Map<string, number>();
  for (const x of d.reactions) poin.set(x.reportId, (poin.get(x.reportId) ?? 0) + 1);
  const deptUser = new Map(d.users.map((u) => [u.id, u.departmentId]));
  return {
    reports: d.reports.filter(cocokMpr(user, f)),
    history: (id) => d.history.get(id) ?? [],
    apresiasi: (id) => poin.get(id) ?? 0,
    deptUser: (id) => deptUser.get(id) ?? null,
  };
}

export const bulanTersedia = (): string[] => [...new Set(db().reports.map((r) => r.reportedAt.slice(0, 7)))].sort().reverse();
