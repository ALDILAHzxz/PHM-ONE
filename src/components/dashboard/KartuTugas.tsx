import { ArrowRight, ShieldAlert, ShieldCheck, UserCheck, type LucideIcon } from 'lucide-react';
import { jumlahTugasPic } from '@/lib/data/repositories/dashboard';
import { jumlahAntrean } from '@/lib/data/repositories/reports';
import { STATUS_TUGAS_AKTIF, STATUS_LABEL } from '@/lib/constants';
import { fmtAngka } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { ButtonLink } from '../ui/Button';

/** DASH-03: kartu tugas sesuai role. */
export function KartuTugas({ user }: { user: SessionUser }) {
  if (user.role === 'ADMIN') return null;
  const antre = jumlahAntrean(user);
  const tugas = jumlahTugasPic(user);
  const isi: { teks: string; n: number; icon: LucideIcon; href: string; aksi: string; tour?: string } =
    user.role === 'KADEPT'
      ? { teks: `${fmtAngka(antre)} laporan menunggu validasi Anda`, n: antre, icon: ShieldCheck, href: '/validasi', aksi: 'Buka antrean', tour: 'kartu-validasi' }
      : user.role === 'PIMPINAN'
        ? { teks: `Eskalasi validasi: ${fmtAngka(antre)}`, n: antre, icon: ShieldAlert, href: '/validasi', aksi: 'Buka antrean', tour: 'kartu-validasi' }
        : {
            // Revisi tahap 2 (7): definisinya disebut di teks, dan tautannya membuka filter yang sama.
            teks: `${fmtAngka(tugas)} tugas aktif untuk Anda (${STATUS_TUGAS_AKTIF.map((s) => STATUS_LABEL[s]).join(' + ')})`,
            n: tugas,
            icon: UserCheck,
            href: `/my-problem?tab=ditugaskan&status=${STATUS_TUGAS_AKTIF.join(',')}`,
            aksi: 'Buka My Problem',
          };
  if (isi.n === 0) return null;
  return (
    <section aria-label="Tugas Anda" data-tour={isi.tour} className="kartu mb-4 flex flex-wrap items-center gap-3 border-primary bg-accent desktop:mb-6">
      <isi.icon className="size-8 shrink-0 text-primary" aria-hidden />
      <p className="min-w-0 flex-1 basis-48 text-h3 font-semibold">{isi.teks}</p>
      <ButtonLink href={isi.href} icon={ArrowRight}>
        {isi.aksi}
      </ButtonLink>
    </section>
  );
}
