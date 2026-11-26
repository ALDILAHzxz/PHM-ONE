import { NavAdmin } from '@/components/admin/NavAdmin';
import { requireUser } from '@/lib/auth/session';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser('admin.access');
  return (
    <>
      <NavAdmin />
      {children}
    </>
  );
}
