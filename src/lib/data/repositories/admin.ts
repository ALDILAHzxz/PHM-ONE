import 'server-only';
import type { TipeMaster } from '../../admin/validation';
import type { Page, User } from '../../types';
import { dipakai } from '../../services/admin';
import { db } from '../store';
import { halamankan } from './reports';

export interface BarisMaster {
  id: string;
  name: string;
  status: 'ACTIVE' | 'INACTIVE';
  indukId: string | null;
  induk: string | null;
  dipakai: string | null;
}

export function daftarMaster(t: TipeMaster, q: string, page: number, pageSize: number): Page<BarisMaster> {
  const d = db();
  const dept = (id?: string | null) => d.departments.find((x) => x.id === id)?.name ?? null;
  const loc = (id?: string | null) => d.locations.find((x) => x.id === id)?.name ?? null;
  const semua: BarisMaster[] =
    t === 'section' ? d.sections.map((x) => ({ ...x, indukId: x.departmentId, induk: dept(x.departmentId), dipakai: null }))
    : t === 'location' ? d.locations.map((x) => ({ ...x, indukId: x.departmentId ?? null, induk: dept(x.departmentId), dipakai: null }))
    : t === 'machine' ? d.machines.map((x) => ({ ...x, indukId: x.locationId, induk: loc(x.locationId), dipakai: null }))
    : (t === 'department' ? d.departments : d.categories).map((x) => ({ ...x, indukId: null, induk: null, dipakai: null }));
  const k = q.toLowerCase();
  const h = halamankan(
    semua.filter((x) => !k || `${x.name} ${x.induk ?? ''}`.toLowerCase().includes(k)).sort((a, b) => a.name.localeCompare(b.name, 'id')),
    page,
    pageSize,
  );
  return { ...h, items: h.items.map((x) => ({ ...x, dipakai: dipakai(t, x.id) })) };
}

export interface FilterPengguna {
  q: string;
  role: string[];
  dept: string;
  status: string[];
}

export function daftarPengguna(f: FilterPengguna, page: number, pageSize: number): Page<User & { departmentName: string }> {
  const d = db();
  const q = f.q.toLowerCase();
  const arr = d.users
    .filter(
      (u) =>
        (!q || `${u.nik} ${u.name}`.toLowerCase().includes(q)) &&
        (!f.role.length || f.role.includes(u.role)) &&
        (!f.dept || u.departmentId === f.dept) &&
        (!f.status.length || f.status.includes(u.status)),
    )
    .sort((a, b) => a.nik.localeCompare(b.nik));
  const h = halamankan(arr, page, pageSize);
  return { ...h, items: h.items.map((u) => ({ ...u, departmentName: d.departments.find((x) => x.id === u.departmentId)?.name ?? '–' })) };
}
