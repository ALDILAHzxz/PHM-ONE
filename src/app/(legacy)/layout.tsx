import { notFound } from 'next/navigation';
import '@/legacy/legacy.css';
import { requireUser } from '@/lib/auth/session';
import { isFeatureManufaktur } from '@/lib/env';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { ROLE_LABEL } from '@/lib/constants';
import { inisial } from '@/lib/format';
import { AuthProvider } from '@/legacy/context/AuthContext';
import { OperationsProvider } from '@/legacy/context/OperationsContext';
import type { RoleType, User as LegacyUser } from '@/legacy/types';
import type { Role } from '@/lib/types';

// Pemetaan role hanya agar modul lama bisa dibuka saat feature flag menyala.
const PETA: Record<Role, RoleType[]> = {
  KARYAWAN: ['operator'],
  LEADER: ['supervisor'],
  KADEPT: ['supervisor', 'ppic'],
  PIMPINAN: ['management'],
  ADMIN: ['sysadmin'],
};

/** Modul lama PHM One: 404 saat NEXT_PUBLIC_FEATURE_MANUFAKTUR bukan "true" (PRD §6.1). */
export default async function LegacyLayout({ children }: { children: React.ReactNode }) {
  if (!isFeatureManufaktur()) notFound();
  const u = await requireUser();
  const user: LegacyUser = {
    id: 0,
    employee_number: u.nik,
    name: u.name,
    email: '',
    position: ROLE_LABEL[u.role],
    department: namaDepartemen(u.departmentId),
    roles: PETA[u.role],
    status: 'active',
    is_demo: true,
    avatar_initials: inisial(u.name),
  };
  return (
    <div className="legacy">
      <AuthProvider sesi={user}>
        <OperationsProvider>{children}</OperationsProvider>
      </AuthProvider>
    </div>
  );
}
