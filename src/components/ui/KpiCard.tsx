import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtAngka } from '@/lib/format';
import { NADA_LATAR, NADA_TEKS, type NadaBadge } from './Badge';

export function KpiCard({ label, nilai, ket, icon: Icon, nada, href, info }: {
  label: string; nilai: number | string; ket?: string; icon: LucideIcon; nada?: NadaBadge; href?: string;
  /** Definisi singkat angka ini (MPR-01, DSH-01): jadi `title` sekaligus teks pembaca layar. */
  info?: string;
}) {
  const isi = (
    <>
      <span className={cn('absolute inset-y-0 left-0 w-1', nada ? NADA_LATAR[nada] : 'bg-primary-solid')} aria-hidden />
      <span className="flex items-start justify-between gap-2">
        <span className="text-meta font-semibold text-muted-foreground">{label}</span>
        <Icon className={cn('size-5 shrink-0', nada ? NADA_TEKS[nada] : 'text-primary')} aria-hidden />
      </span>
      <span className="angka-rata mt-1 block text-h1 font-bold desktop:text-angka">{typeof nilai === 'number' ? fmtAngka(nilai) : nilai}</span>
      {ket && <span className="mt-0.5 block text-meta text-muted-foreground">{ket}</span>}
      {info && <span className="sr-only">{info}</span>}
    </>
  );
  const kelas = 'relative block h-full overflow-hidden rounded-kartu border border-border bg-card p-3.5 pl-4 shadow-kartu desktop:p-4 desktop:pl-5';
  return href ? (
    <Link href={href} scroll={false} data-kpi={label} title={info} className={cn(kelas, 'transition-colors hover:border-primary hover:bg-accent')}>
      {isi}
    </Link>
  ) : (
    <div className={kelas} data-kpi={label} title={info}>
      {isi}
    </div>
  );
}
