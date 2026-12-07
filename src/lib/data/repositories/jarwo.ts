import 'server-only';
import { bisaBaca } from '../../auth/permissions';
import { ymd } from '../../format';
import type { JarwoReport, Page, Priority, ReportStatus, SessionUser } from '../../types';
import { db } from '../store';
import { halamankan, hariIni } from './reports';

export interface BarisJarwo extends JarwoReport {
  departmentName: string | null;
  dpr: { id: string; reportNumber: string; status: ReportStatus; boleh: boolean } | null;
  overdue: boolean;
}

export interface FilterJarwo {
  q: string;
  dept: string;
  status: string[];
  priority: Priority[];
  dari: string | null;
  sampai: string | null;
  arsip: boolean;
}

export const cariJarwo = (id: string): JarwoReport | null => (id ? (db().jarwo.find((j) => j.id === id) ?? null) : null);

/** Belum ditangani: masih terbuka dan belum menjadi DPR. */
export const belumDitangani = (j: JarwoReport) => j.jarwoStatus === 'TERBUKA' && j.linkedReportId === null;

function saringJarwo(f: FilterJarwo, abaikanDept = false): JarwoReport[] {
  const q = f.q.toLowerCase();
  return db().jarwo.filter((j) => {
    // Arsip = sudah ditutup di sumber Jarwo (status Jarwo hanya dibaca).
    if ((j.jarwoStatus === 'TERTUTUP') !== f.arsip) return false;
    if (!abaikanDept && f.dept && (f.dept === 'belum' ? j.departmentId !== null : j.departmentId !== f.dept)) return false;
    if (f.status.length) {
      const cocok = (f.status.includes('belum-ditangani') && belumDitangani(j)) || (f.status.includes('belum-dipetakan') && j.departmentId === null);
      if (!cocok) return false;
    }
    if (f.priority.length && !f.priority.includes(j.priority)) return false;
    const t = ymd(j.receivedAt);
    if (f.dari && t < f.dari) return false;
    if (f.sampai && t > f.sampai) return false;
    return !q || `${j.sourceNumber} ${j.customer} ${j.partName} ${j.partNumber ?? ''} ${j.penyebab} ${j.picName ?? ''}`.toLowerCase().includes(q);
  });
}

export function daftarJarwo(u: SessionUser, f: FilterJarwo, page: number, pageSize: number): Page<BarisJarwo> {
  const d = db();
  const today = hariIni();
  const arr = saringJarwo(f).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  const h = halamankan(arr, page, pageSize);
  return {
    ...h,
    items: h.items.map((j) => {
      const r = j.linkedReportId ? d.reportIndex.get(j.linkedReportId) : undefined;
      return {
        ...j,
        departmentName: d.departments.find((x) => x.id === j.departmentId)?.name ?? null,
        dpr: r ? { id: r.id, reportNumber: r.reportNumber, status: r.status, boleh: bisaBaca(u, r) } : null,
        overdue: j.jarwoStatus === 'TERBUKA' && j.dueDate !== null && j.dueDate < today,
      };
    }),
  };
}

export function sebaranJarwo(f: FilterJarwo): { id: string; name: string; n: number }[] {
  const m = new Map<string, number>();
  for (const j of saringJarwo(f, true)) m.set(j.departmentId ?? 'belum', (m.get(j.departmentId ?? 'belum') ?? 0) + 1);
  const nama = (id: string) => (id === 'belum' ? 'Belum dipetakan' : (db().departments.find((d) => d.id === id)?.name ?? id));
  return [...m].map(([id, n]) => ({ id, name: nama(id), n })).sort((a, b) => b.n - a.n);
}

/** DASH-05. DSH-02: kartu dashboard butuh daftarnya, bukan hanya jumlahnya. */
export function jarwoBelumDitangani(dept: string | null): JarwoReport[] {
  return db()
    .jarwo.filter((j) => belumDitangani(j) && (dept === null || j.departmentId === dept))
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
}

/** DASH-05 */
export const jarwoTerbuka = (dept: string | null): number => jarwoBelumDitangani(dept).length;
