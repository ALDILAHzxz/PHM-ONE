/** Potongan tata letak tanpa state: judul halaman, kartu, keadaan kosong/galat, skeleton. */
import Link from 'next/link';
import { ChevronRight, CircleHelp, Inbox, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Reveal } from './Reveal';

export function PageHeader({ title, desc, actions, children }: { title: ReactNode; desc?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3 desktop:mb-6">
      <div className="min-w-0 max-w-baca">
        <h1 className="text-h1-hp font-bold text-foreground desktop:text-h1">{title}</h1>
        {desc && <p className="mt-1 text-body text-muted-foreground">{desc}</p>}
        {children}
      </div>
      {actions && <div className="tanpa-cetak flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Card({ title, desc, actions, children, className, as: As = 'section', id }: {
  title?: ReactNode;
  desc?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
  id?: string;
}) {
  // REV-G1: setiap kartu memudar naik saat pertama kali terlihat.
  return (
    <Reveal as={As} className={cn('kartu min-w-0', className)} id={id}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            {title && <h2 className="text-h3 font-semibold text-foreground">{title}</h2>}
            {desc && <p className="mt-0.5 text-meta text-muted-foreground">{desc}</p>}
          </div>
          {actions}
        </div>
      )}
      {children}
    </Reveal>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, desc, action }: { icon?: LucideIcon; title: string; desc?: string; action?: ReactNode }) {
  return (
    <div className="kartu flex flex-col items-center px-6 py-10 text-center">
      <Icon className="size-12 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      <h2 className="mt-3 text-h3 font-semibold">{title}</h2>
      {desc && <p className="mt-1 max-w-baca text-body text-muted-foreground">{desc}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function KartuGalat({ title = 'Data gagal dimuat', desc, action }: { title?: string; desc: string; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-kartu border border-status-overdue bg-status-overdue-soft p-5 text-status-overdue-strong">
      <div className="flex items-start gap-3">
        <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div>
          <h2 className="text-h3 font-semibold">{title}</h2>
          <p className="mt-0.5 text-body">{desc}</p>
        </div>
      </div>
      {action}
    </div>
  );
}

export function SkeletonHalaman() {
  return (
    <div role="status" aria-label="Memuat" className="space-y-4">
      <div className="kerangka h-9 w-64 max-w-full" />
      <div className="kerangka h-5 w-80 max-w-full" />
      <div className="kerangka h-12 w-full" />
      <SkeletonDaftar />
    </div>
  );
}

export function SkeletonDaftar({ baris = 6 }: { baris?: number }) {
  return (
    <div aria-hidden className="space-y-3">
      {Array.from({ length: baris }, (_, i) => (
        <div key={i} className="kartu space-y-3">
          <div className="flex justify-between gap-4">
            <div className="kerangka h-5 w-40" />
            <div className="kerangka h-6 w-24" />
          </div>
          <div className="kerangka h-4 w-full" />
          <div className="kerangka h-4 w-2/3" />
        </div>
      ))}
    </div>
  );
}

export interface Remah {
  label: string;
  href?: string;
}

export function Breadcrumb({ items }: { items: Remah[] }) {
  return (
    <nav aria-label="Breadcrumb" className="tanpa-cetak mb-2">
      <ol className="flex flex-wrap items-center gap-1 text-meta text-muted-foreground">
        {items.map((x, i) => (
          <li key={i} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-4" aria-hidden />}
            {x.href ? (
              <Link href={x.href} className="rounded text-primary underline-offset-2 hover:underline">
                {x.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined}>{x.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Pasangan label–nilai pada detail. */
export function Info({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-meta text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 break-words text-body font-medium text-foreground">{children || '–'}</dd>
    </div>
  );
}

export function Catatan({ icon: Icon, children, nada = 'netral' }: { icon?: LucideIcon; children: ReactNode; nada?: 'netral' | 'pending' | 'rejected' | 'progress' }) {
  const kelas = {
    netral: 'bg-accent text-foreground',
    pending: 'bg-status-pending-soft text-status-pending-strong',
    rejected: 'bg-status-rejected-soft text-status-rejected-strong',
    progress: 'bg-status-progress-soft text-status-progress-strong',
  }[nada];
  return (
    <div className={cn('flex items-start gap-2 rounded-kontrol px-3 py-2.5 text-meta', kelas)}>
      {Icon && <Icon className="mt-0.5 size-[18px] shrink-0" aria-hidden />}
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/**
 * Definisi angka (MPR-01, DSH-01). Dipakai di bawah deret KPI.
 *
 * Sengaja memakai `<details>`, bukan tooltip hover: di lantai produksi halaman
 * ini dibuka dari ponsel, dan tooltip hover tidak bisa dibuka dengan sentuhan.
 */
export function DefinisiAngka({ judul = 'Apa arti angka-angka ini?', items }: { judul?: string; items: { k: string; v: string }[] }) {
  return (
    <details className="rounded-kartu border border-border bg-card px-3.5 text-meta desktop:px-4">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 font-semibold text-primary [&::-webkit-details-marker]:hidden">
        <CircleHelp className="size-4 shrink-0" aria-hidden />
        {judul}
      </summary>
      <dl className="space-y-1.5 pb-3 text-muted-foreground">
        {items.map((x) => (
          <div key={x.k}>
            <dt className="inline font-semibold text-foreground">{x.k}: </dt>
            <dd className="inline">{x.v}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
