import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { FormMasuk } from '@/components/auth/FormMasuk';
import { Logo } from '@/components/layout/Logo';
import { pathAman } from '@/lib/auth/routes';
import { getUser } from '@/lib/auth/session';
import { NIK_DEMO, SANDI_DEMO } from '@/lib/data/seed/master';
import { pastikanDb } from '@/lib/data/store';
import { namaDepartemen, semuaUser } from '@/lib/data/repositories/master';
import { ROLE_LABEL } from '@/lib/constants';
import { isDemoMode } from '@/lib/env';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Masuk' };

export default async function Masuk({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const next = pathAman(sp1(sp, 'next'), '/dashboard');
  if (await getUser()) redirect(next);
  await pastikanDb();

  // Daftar akun demo hanya dikirim ke klien saat DEMO_MODE=true.
  const demo = isDemoMode();
  const akun = demo
    ? NIK_DEMO.map((nik) => semuaUser().find((u) => u.nik === nik))
        .filter((u) => u !== undefined)
        .map((u) => ({ nik: u.nik, nama: u.name, role: ROLE_LABEL[u.role], dept: namaDepartemen(u.departmentId) }))
    : [];

  return (
    /*
     * REV-C: latar tidak lagi polos. Dua lapis di belakang kartu:
     * 1. gradasi navy -> indigo dengan sentuhan coral di pojok kanan atas;
     * 2. pola logo PHM berulang dalam grid diagonal (-20deg), opasitas 8%.
     * Keduanya dekoratif murni, jadi aria-hidden dan tidak bisa difokus.
     */
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-sidebar">
      <div aria-hidden className="pointer-events-none absolute inset-0 latar-masuk" />
      <div aria-hidden className="pointer-events-none absolute inset-0 cap-logo" />

      <main className="relative mx-auto flex w-full max-w-[26.25rem] flex-1 flex-col justify-center px-4 py-8">
        <div className="kartu p-6 shadow-modal">
          <div className="mb-6 text-center">
            <Logo className="mx-auto size-14 desktop:size-16" priority />
            <h1 className="mt-3 text-h1-hp font-bold">PHM-ONE</h1>
            <p className="text-body text-muted-foreground">PT Putra Hatim Mandiri</p>
          </div>
          <FormMasuk next={next} alasan={sp1(sp, 'alasan')} akun={akun} sandiDemo={demo ? SANDI_DEMO : ''} />
        </div>
      </main>
    </div>
  );
}
