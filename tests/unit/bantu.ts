import type { ProblemReport, Role, User } from '@/lib/types';

export function user(id: string, role: Role, departmentId: string, lain: Partial<User> = {}): User {
  return {
    id, nik: id.toUpperCase(), name: `Nama ${id}`, role, departmentId, canManagePo: false, status: 'ACTIVE',
    mustChangePassword: false, onboardingShownAt: null, onboardingCompletedAt: null, ...lain,
  };
}

export function laporan(lain: Partial<ProblemReport> = {}): ProblemReport {
  return {
    id: 'r1', reportNumber: 'DPR-202611-0001', reportedAt: '2026-11-20T02:00:00.000Z', createdAt: '2026-11-20T02:05:00.000Z',
    createdById: 'kry-prod', reportedForId: null, departmentId: 'produksi', locationId: null, machineId: 'm1', categoryId: 'dies',
    dampak: ['QUALITY'], description: 'Contoh masalah untuk uji', priority: 'MEDIUM', jenis: 'MASALAH', dueDate: '2026-11-30',
    picDepartmentIds: ['engineering'], picUserIds: ['kry-eng'], status: 'OPEN', wasRejected: false, source: 'MANUAL', archived: false,
    ...lain,
  };
}

export const U = {
  kryProd: user('kry-prod', 'KARYAWAN', 'produksi'),
  ldrProd: user('ldr-prod', 'LEADER', 'produksi'),
  kdpProd: user('kdp-prod', 'KADEPT', 'produksi'),
  kryEng: user('kry-eng', 'KARYAWAN', 'engineering'),
  kryEng2: user('kry-eng2', 'KARYAWAN', 'engineering'),
  ldrEng: user('ldr-eng', 'LEADER', 'engineering'),
  kdpEng: user('kdp-eng', 'KADEPT', 'engineering'),
  kryQc: user('kry-qc', 'KARYAWAN', 'qc-proses'),
  ldrQc: user('ldr-qc', 'LEADER', 'qc-proses'),
  kdpQc: user('kdp-qc', 'KADEPT', 'qc-proses'),
  ldrPur: user('ldr-pur', 'LEADER', 'purchasing', { canManagePo: true }),
  pmp: user('pmp', 'PIMPINAN', 'management'),
  adm: user('adm', 'ADMIN', 'general-affair'),
};

export const SEMUA = Object.values(U);
/** Rabu 25 Nov 2026, 10.00 WIB. */
export const NOW = new Date('2026-11-25T03:00:00.000Z');
