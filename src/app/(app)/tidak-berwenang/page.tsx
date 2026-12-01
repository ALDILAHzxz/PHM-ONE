import { LayoutDashboard, Lock } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/Button';
import { requireUser } from '@/lib/auth/session';
import { sp1, type SP } from '@/lib/report/query';
import { ATURAN_RUTE } from '@/lib/auth/routes';

export const metadata: Metadata = { title: 'Akses ditolak' };

export default async function TidakBerwenang({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser();
  const sp = await searchParams;
  // Hanya teks yang dikenal yang ditampilkan, agar URL tidak bisa menyisipkan pesan palsu.
  const khusus = ATURAN_RUTE.find((a) => a.khusus === sp1(sp, 'khusus'))?.khusus;
  return (
    <div className="kartu mx-auto mt-6 flex max-w-form flex-col items-center px-6 py-12 text-center">
      <span className="inline-flex size-16 items-center justify-center rounded-pil bg-accent text-primary">
        <Lock className="size-8" aria-hidden />
      </span>
      <h1 className="mt-4 text-h1-hp font-bold">Akses ditolak</h1>
      <p className="mt-2 text-body text-muted-foreground">
        {sp1(sp, 'jenis') === 'laporan'
          ? 'Anda tidak punya akses ke laporan ini.'
          : khusus
            ? `Halaman ini khusus ${khusus}.`
            : 'Anda tidak berwenang membuka halaman atau data ini.'}
      </p>
      <ButtonLink href="/dashboard" icon={LayoutDashboard} className="mt-6">
        Kembali ke Dashboard
      </ButtonLink>
    </div>
  );
}
