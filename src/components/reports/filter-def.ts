import 'server-only';
import { JENIS_LABEL, PRIORITIES, STATUS_LABEL, STATUSES } from '@/lib/constants';
import { isLintasDepartemen } from '@/lib/auth/permissions';
import { namaDepartemen, opsiDepartemen, opsiKategori, opsiPic } from '@/lib/data/repositories/master';
import type { SessionUser } from '@/lib/types';
import type { FilterDef } from '../ui/SearchFilterBar';

const opsi = (arr: readonly string[], label: (x: string) => string = (x) => x) => arr.map((value) => ({ value, label: label(value) }));

export const F_STATUS: FilterDef = {
  key: 'status',
  label: 'Status',
  multi: true,
  options: [...opsi(STATUSES, (s) => STATUS_LABEL[s as keyof typeof STATUS_LABEL]), { value: 'OVERDUE', label: 'OVERDUE' }],
};
export const F_PRIORITY: FilterDef = { key: 'priority', label: 'Priority', multi: true, options: opsi(PRIORITIES) };
export const F_JENIS: FilterDef = { key: 'jenis', label: 'Jenis', options: opsi(Object.keys(JENIS_LABEL), (j) => JENIS_LABEL[j as keyof typeof JENIS_LABEL]) };
export const fKategori = (): FilterDef => ({ key: 'kategori', label: 'Kategori', multi: true, panjang: true, options: opsiKategori() });
export const fDept = (): FilterDef => ({ key: 'dept', label: 'Department', panjang: true, options: opsiDepartemen() });
export const fPic = (): FilterDef => ({ key: 'pic', label: 'PIC', panjang: true, options: opsiPic().map(({ value, label }) => ({ value, label })) });

/** Department hanya bisa diganti role lintas departemen; selainnya chip gembok. */
export function filterDept(u: SessionUser): { filters: FilterDef[]; terkunci: string[] } {
  return isLintasDepartemen(u) ? { filters: [fDept()], terkunci: [] } : { filters: [], terkunci: [`Department: ${namaDepartemen(u.departmentId)}`] };
}
