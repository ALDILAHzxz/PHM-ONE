import type { Metadata } from 'next';
import { KelolaPengguna } from '@/components/admin/KelolaPengguna';
import { fDept } from '@/components/reports/filter-def';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { requireUser } from '@/lib/auth/session';
import { ROLE_LABEL, ROLES } from '@/lib/constants';
import { daftarPengguna } from '@/lib/data/repositories/admin';
import { opsiDepartemen } from '@/lib/data/repositories/master';
import { isDemoMode } from '@/lib/env';
import { bacaHalaman, sp1, spBanyak, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Pengguna' };

export default async function Pengguna({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('admin.access');
  const sp = await searchParams;
  const { page, pageSize } = bacaHalaman(sp);
  const h = daftarPengguna({ q: sp1(sp, 'q'), role: spBanyak(sp, 'role'), dept: sp1(sp, 'dept'), status: spBanyak(sp, 'status') }, page, pageSize);
  return (
    <>
      <PageHeader title="Pengguna" desc="Role dan departemen ditetapkan di sini. Pengguna tidak bisa mengubahnya sendiri." />
      <SearchFilterBar
        placeholder="Cari NIK atau nama…"
        filters={[
          { key: 'role', label: 'Role', multi: true, options: ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] })) },
          { key: 'status', label: 'Status', multi: true, options: [{ value: 'ACTIVE', label: 'Aktif' }, { value: 'INACTIVE', label: 'Nonaktif' }, { value: 'LOCKED', label: 'Terkunci' }] },
          fDept(),
        ]}
        total={h.total}
        satuan="pengguna"
      />
      <div data-tour="admin-pengguna">
        <KelolaPengguna
          rows={h.items.map(({ id, nik, name, role, departmentId, departmentName, canManagePo, status }) => ({ id, nik, name, role, departmentId, departmentName, canManagePo, status }))}
          departemen={opsiDepartemen()}
          sayaId={user.id}
          demo={isDemoMode()}
        />
      </div>
      {h.total === 0 && <EmptyState title="Tidak ada pengguna yang cocok" desc="Ubah kata cari atau filter." />}
      <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
    </>
  );
}
