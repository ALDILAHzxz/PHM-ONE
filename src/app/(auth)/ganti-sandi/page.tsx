import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormSandi } from '@/components/auth/FormSandi';
import { PhmLogo } from '@/components/brand/PhmLogo';
import { ToastProvider } from '@/components/ui/Toast';
import { pathAman } from '@/lib/auth/routes';
import { getUser, wajibGantiSandi } from '@/lib/auth/session';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Ganti kata sandi' };

export default async function GantiSandi({ searchParams }: { searchParams: Promise<SP> }) {
  const u = await getUser();
  if (!u) redirect('/masuk');
  const wajib = wajibGantiSandi(u);
  return (
    <ToastProvider>
      <main className="mx-auto flex min-h-dvh w-full max-w-[26.25rem] flex-col justify-center px-4 py-8">
        <div className="kartu p-6">
          <div className="mb-5 text-center">
            <PhmLogo className="mx-auto w-20" />
            <h1 className="mt-3 text-h1-hp font-bold">Ganti kata sandi</h1>
            <p className="text-body text-muted-foreground">
              {wajib ? 'Ini pertama kali Anda masuk. Buat kata sandi baru untuk melanjutkan.' : `${u.name} Â· ${u.nik}`}
            </p>
          </div>
          <FormSandi next={pathAman(sp1(await searchParams, 'next'), '/dashboard')} wajib={wajib} />
        </div>
      </main>
    </ToastProvider>
  );
}
