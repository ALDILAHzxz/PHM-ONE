import { redirect } from 'next/navigation';
import { Bheesa } from '@/components/asisten/Bheesa';
import { ModePenuhBheesa } from '@/components/asisten/ModePenuh';
import { BheesaProvider } from '@/components/asisten/konteks';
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
      <BheesaProvider user={user}>
        <Shell
          user={user}
          departemen={namaDepartemen(user.departmentId)}
          peringatanPenyimpanan={user.role === 'ADMIN' && penyimpananBersamaHilang()}
          ingat={klaim?.ingat ?? false}
          ringkasan={{ notifikasi: jumlahBelumDibaca(user), validasi: jumlahAntrean(user) }}
        >
          {children}
        </Shell>
        {/* Satu kali untuk seluruh grup: panel tetap terbuka saat pindah halaman. */}
        <Bheesa user={user} demo={isDemoMode()} />
        {/* REV-F2: splash + layar penuh, dipicu menu sidebar atau tombol Perbesar. */}
        <ModePenuhBheesa user={user} demo={isDemoMode()} />
      </BheesaProvider>
      {/*
        Tur hanya menyapa sendiri selama belum pernah ditampilkan DAN belum
        pernah ditutup. Begitu ia terbuka sekali, `onboardingShownAt` terisi,
        jadi login kedua dan seterusnya tidak lagi disapa — turnya tetap bisa
        dipanggil manual lewat Bantuan › Ulangi tur.
      */}
      <Tour
        role={user.role}
        mulaiOtomatis={user.onboardingShownAt === null && user.onboardingCompletedAt === null && !wajibGantiSandi(user)}
      />
    </ToastProvider>
  );
}
