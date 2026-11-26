import 'server-only';
import type { User } from '../../types';
import { db } from '../store';

export interface Opsi {
  value: string;
  label: string;
  /** Kunci penyaring bertingkat (mis. mesin → area). */
  induk?: string | null;
}

const aktif = <T extends { status: string }>(arr: T[]) => arr.filter((x) => x.status === 'ACTIVE');
const opsi = (x: { id: string; name: string }): Opsi => ({ value: x.id, label: x.name });

export const semuaDepartemen = () => db().departments;
export const namaDepartemen = (id: string) => db().departments.find((x) => x.id === id)?.name ?? id;

export const opsiDepartemen = () => aktif(db().departments).map(opsi);
export const opsiKategori = () => aktif(db().categories).map(opsi);
export const opsiSection = () => aktif(db().sections).map((s) => ({ ...opsi(s), induk: s.departmentId }));
export const opsiLokasi = () => aktif(db().locations).map((l) => ({ ...opsi(l), induk: l.departmentId ?? null }));
export const opsiMesin = () => aktif(db().machines).map((m) => ({ ...opsi(m), induk: m.locationId }));

/** Calon PIC: pengguna aktif selain Admin/Pimpinan. */
export const opsiPic = () =>
  db()
    .users.filter((u) => u.status !== 'INACTIVE' && u.role !== 'ADMIN' && u.role !== 'PIMPINAN')
    .map((u) => ({ ...opsi(u), induk: u.departmentId }));

export const semuaUser = (): User[] => db().users;

export function anggotaDepartemen(departmentId: string): User[] {
  return db().users.filter((u) => u.departmentId === departmentId && u.status !== 'INACTIVE');
}
