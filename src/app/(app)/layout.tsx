import { redirect } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { ToastProvider } from '@/components/ui/Toast';
import { Tour } from '@/components/ui/Tour';
import { getUser, klaimSesi, wajibGantiSandi } from '@/lib/auth/session';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { jumlahBelumDibaca } from '@/lib/data/repositories/notifications';
import { jumlahAntrean } from '@/lib/data/repositories/reports';
import { isDemoMode } from '@/lib/env';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect('/masuk');
  const klaim = await klaimSesi();
  return (
    <ToastProvider>
      <Shell
        user={user}
        departemen={namaDepartemen(user.departmentId)}
        demo={isDemoMode()}
        ingat={klaim?.ingat ?? false}
        ringkasan={{ notifikasi: jumlahBelumDibaca(user), validasi: jumlahAntrean(user) }}
      >
        {children}
      </Shell>
      <Tour role={user.role} userId={user.id} mulaiOtomatis={user.onboardingCompletedAt === null && !wajibGantiSandi(user)} />
    </ToastProvider>
  );
}
