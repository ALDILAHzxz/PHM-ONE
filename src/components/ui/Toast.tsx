'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ItemToast {
  id: number;
  teks: string;
  nada: 'sukses' | 'galat';
}

const Ctx = createContext<(teks: string, nada?: ItemToast['nada']) => void>(() => {});
export const useToast = () => useContext(Ctx);

let urut = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<ItemToast[]>([]);
  const tutup = useCallback((id: number) => setDaftar((d) => d.filter((x) => x.id !== id)), []);
  const tampil = useCallback(
    (teks: string, nada: ItemToast['nada'] = 'sukses') => {
      const id = ++urut;
      setDaftar((d) => [...d.slice(-2), { id, teks, nada }]);
      setTimeout(() => tutup(id), 5000);
    },
    [tutup],
  );

  return (
    <Ctx.Provider value={tampil}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="tanpa-cetak pointer-events-none fixed inset-x-4 bottom-[calc(var(--h-bottomnav)+1rem+env(safe-area-inset-bottom))] z-toast flex flex-col items-center gap-2 desktop:inset-x-auto desktop:bottom-6 desktop:right-6 desktop:items-end"
      >
        {daftar.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-kartu border bg-card px-4 py-2 text-body font-medium shadow-pop',
              t.nada === 'sukses' ? 'border-status-completed' : 'border-status-overdue',
            )}
          >
            {t.nada === 'sukses' ? (
              <CircleCheck className="size-5 shrink-0 text-status-completed-strong" aria-hidden />
            ) : (
              <CircleAlert className="size-5 shrink-0 text-status-overdue-strong" aria-hidden />
            )}
            <span className="min-w-0 flex-1 break-words">{t.teks}</span>
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              onClick={() => tutup(t.id)}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol hover:bg-muted"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
