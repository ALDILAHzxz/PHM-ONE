import { z } from 'zod';
import { ROLES } from '../constants';
import type { Role } from '../types';

export const TIPE_MASTER = ['department', 'section', 'location', 'machine', 'category'] as const;
export type TipeMaster = (typeof TIPE_MASTER)[number];

export const MASTER_LABEL: Record<TipeMaster, string> = {
  department: 'Department',
  section: 'Section',
  location: 'Line / Area',
  machine: 'Mesin',
  category: 'Kategori',
};

export const skemaMaster = z.object({
  tipe: z.enum(TIPE_MASTER),
  id: z.string().max(60).optional(),
  name: z.string().trim().min(2, 'Nama minimal 2 karakter.').max(60, 'Nama maksimal 60 karakter.'),
  induk: z.string().max(60).nullable().optional(),
});
export const skemaMasterStatus = z.object({ tipe: z.enum(TIPE_MASTER), id: z.string().max(60), status: z.enum(['ACTIVE', 'INACTIVE']) });
export const skemaMasterHapus = z.object({ tipe: z.enum(TIPE_MASTER), id: z.string().max(60) });

export const skemaPengguna = z.object({
  id: z.string().max(60).optional(),
  nik: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]+(-[A-Z0-9]+)+$/, 'NIK berupa huruf/angka dipisah tanda hubung, contoh PHM-KRY-016.')
    .max(20),
  name: z.string().trim().min(3, 'Nama minimal 3 karakter.').max(60),
  role: z.enum(ROLES as [Role], { error: 'Pilih role.' }),
  departmentId: z.string().min(1, 'Pilih departemen.').max(60),
  canManagePo: z.boolean(),
});
export type PenggunaInput = z.output<typeof skemaPengguna>;
