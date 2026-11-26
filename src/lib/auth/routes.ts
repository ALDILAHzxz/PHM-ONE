/** Penjaga rute (PRD §6.1). Aman untuk edge: dipakai middleware.ts. */
import type { Role } from '../types';

export interface KlaimRute {
  role: Role;
  canManagePo: boolean;
}

interface AturanRute {
  prefix: string;
  izin: (k: KlaimRute) => boolean;
  /** Dipakai kalimat "Halaman ini khusus …". */
  khusus: string;
}

const role =
  (...daftar: Role[]) =>
  (k: KlaimRute) =>
    daftar.includes(k.role);

// Urutan penting: yang lebih spesifik lebih dulu.
export const ATURAN_RUTE: AturanRute[] = [
  { prefix: '/admin', izin: role('ADMIN'), khusus: 'Administrator' },
  { prefix: '/validasi', izin: role('KADEPT', 'PIMPINAN'), khusus: 'Kepala Departemen dan Pimpinan' },
  {
    prefix: '/reports/new',
    izin: role('KARYAWAN', 'LEADER', 'KADEPT', 'ADMIN'),
    khusus: 'Karyawan, Leader, Kepala Departemen, dan Administrator',
  },
  {
    prefix: '/my-problem',
    izin: role('KARYAWAN', 'LEADER', 'KADEPT'),
    khusus: 'Karyawan, Leader, dan Kepala Departemen',
  },
  {
    prefix: '/analysis',
    izin: role('LEADER', 'KADEPT', 'PIMPINAN', 'ADMIN'),
    khusus: 'Leader, Kepala Departemen, Pimpinan, dan Administrator',
  },
  {
    prefix: '/purchasing/po/new',
    izin: (k) => k.role === 'ADMIN' || (k.canManagePo && k.role !== 'PIMPINAN'),
    khusus: 'pengelola Purchase Order',
  },
  {
    prefix: '/purchasing',
    izin: (k) => k.canManagePo || k.role === 'PIMPINAN' || k.role === 'ADMIN',
    khusus: 'pengelola Purchase Order',
  },
];

export const RUTE_PUBLIK = ['/masuk'];

export function cocokPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

export function aturanUntuk(path: string): AturanRute | undefined {
  return ATURAN_RUTE.find((a) => cocokPrefix(path, a.prefix));
}

export function bolehRute(path: string, k: KlaimRute): boolean {
  const a = aturanUntuk(path);
  return a ? a.izin(k) : true;
}

/** Hanya path internal yang boleh menjadi tujuan `next`/`from`. */
export function pathAman(nilai: string | null | undefined, cadangan: string): string {
  if (!nilai || !nilai.startsWith('/') || nilai.startsWith('//') || nilai.includes('\\')) return cadangan;
  return nilai;
}
