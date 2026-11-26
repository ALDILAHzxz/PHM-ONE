'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

type Tab = 'informasi' | 'bukti' | 'riwayat';
const Ctx = createContext<Tab>('informasi');

const TAB: [Tab, string][] = [
  ['informasi', 'Informasi'],
  ['bukti', 'Bukti'],
  ['riwayat', 'Riwayat'],
];

/** Tab hanya berlaku di bawah 1024px; di desktop semua bagian tampil. */
export function TabDetail({ children }: { children: ReactNode }) {
  const [tab, setTab] = useState<Tab>('informasi');
  return (
    <Ctx.Provider value={tab}>
      <div role="tablist" aria-label="Bagian laporan" className="tanpa-cetak mb-4 grid grid-cols-3 rounded-kontrol border border-border bg-card p-1 desktop:hidden">
        {TAB.map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn('min-h-11 rounded-kontrol text-formlabel font-semibold', tab === k ? 'bg-accent text-primary' : 'text-muted-foreground')}
          >
            {l}
          </button>
        ))}
      </div>
      {children}
    </Ctx.Provider>
  );
}

export function BagianTab({ tab, children, className }: { tab: Tab; children: ReactNode; className?: string }) {
  const aktif = useContext(Ctx);
  return <div className={cn(className, aktif !== tab && 'hidden desktop:block print:block')}>{children}</div>;
}
