import { redirect } from 'next/navigation';
import { Shell } from '@/components/layout/Shell';
import { ToastProvider } from '@/components/ui/Toast';
import { Tour } from '@/components/ui/Tour';
import { getUser, klaimSesi, wajibGantiSandi } from '@/lib/auth/session';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { jumlahBelumDibaca } from '@/lib/data/repositories/notifications';
import { jumlahAntrean } from '@/lib/data/repositories/reports';
import { penyimpananBersamaHilang } from '@/lib/data/store';
import { isDemoMode } from '@/lib/env';

// Data selalu dibaca ulang dari server setelah aksi tulis (FIX-02).
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  // Token sah tetapi pengguna/versi sesi tidak cocok dengan data: minta masuk ulang (FIX-04).
  if (!user) redirect((await klaimSesi()) ? '/masuk?alasan=sesi' : '/masuk');
  const klaim = await klaimSesi();
  return (
    <ToastProvider>
      <Shell
        user={user}
        departemen={namaDepartemen(user.departmentId)}
        demo={isDemoMode()}
        peringatanPenyimpanan={user.role === 'ADMIN' && penyimpananBersamaHilang()}
        ingat={klaim?.ingat ?? false}
        ringkasan={{ notifikasi: jumlahBelumDibaca(user), validasi: jumlahAntrean(user) }}
      >
        {children}
      </Shell>
      <Tour role={user.role} userId={user.id} mulaiOtomatis={user.onboardingCompletedAt === null && !wajibGantiSandi(user)} />
    </ToastProvider>
  );
}
