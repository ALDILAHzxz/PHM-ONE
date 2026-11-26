'use client';

import { CircleAlert, CircleHelp } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/** Label di atas input, penanda "(wajib)", teks bantuan, dan galat (design.md §4.7). */
export function Field({
  id,
  label,
  wajib,
  bantuan,
  galat,
  contoh,
  children,
  className,
}: {
  id: string;
  label: string;
  wajib?: boolean;
  bantuan?: ReactNode;
  galat?: string;
  /** HELP-03: isi popover (?). */
  contoh?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('min-w-0', className)} id={`f-${id}`}>
      <div className="mb-1 flex min-h-6 items-center gap-1">
        <label htmlFor={id} className="text-formlabel font-semibold text-foreground">
          {label} {wajib && <span className="font-semibold text-brand-strong">(wajib)</span>}
        </label>
        {contoh && <BantuanKontekstual label={label}>{contoh}</BantuanKontekstual>}
      </div>
      {children}
      {galat ? (
        <p role="alert" id={`${id}-ket`} className="mt-1 flex items-start gap-1.5 text-meta font-medium text-status-overdue-strong">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {galat}
        </p>
      ) : (
        bantuan && (
          <p id={`${id}-ket`} className="mt-1 text-meta text-muted-foreground">
            {bantuan}
          </p>
        )
      )}
    </div>
  );
}

export function BantuanKontekstual({ label, children }: { label: string; children: ReactNode }) {
  const [buka, setBuka] = useState(false);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label={`Bantuan: ${label}`}
        aria-expanded={buka}
        onClick={() => setBuka((b) => !b)}
        onBlur={() => setBuka(false)}
        onKeyDown={(e) => e.key === 'Escape' && setBuka(false)}
        className="-my-2.5 inline-flex size-11 items-center justify-center rounded-kontrol text-primary hover:bg-accent"
      >
        <CircleHelp className="size-5" aria-hidden />
      </button>
      {buka && (
        <span
          role="note"
          className="absolute left-0 top-full z-nav mt-1 block w-72 max-w-[calc(100vw-4rem)] -translate-x-1/3 rounded-kartu border border-border bg-card p-3 text-meta font-normal text-foreground shadow-pop"
        >
          {children}
        </span>
      )}
    </span>
  );
}
