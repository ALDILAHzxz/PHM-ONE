'use client';

import { Bot } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

export const DURASI_SPLASH = 1200;

/**
 * Splash screen Bheesa (REV-F3).
 *
 * Kepala robot berputar di tengah layar penuh, lalu memudar ke tampilan Bheesa.
 * Bila pengguna meminta pengurangan gerak, robot tidak berputar dan splash
 * langsung hilang — tidak ada yang menunggu animasi yang tidak dia lihat.
 */
export function SplashBheesa({ onSelesai }: { onSelesai: () => void }) {
  const [keluar, setKeluar] = useState(false);

  useEffect(() => {
    const diam =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (diam) {
      onSelesai();
      return;
    }

    const t1 = setTimeout(() => setKeluar(true), DURASI_SPLASH - 220);
    const t2 = setTimeout(onSelesai, DURASI_SPLASH);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [onSelesai]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'fixed inset-0 z-tur flex flex-col items-center justify-center gap-4 bg-sidebar text-sidebar-foreground',
        'transition-opacity duration-200 motion-reduce:transition-none',
        keluar ? 'opacity-0' : 'opacity-100',
      )}
    >
      <span className="relative inline-flex size-24 items-center justify-center">
        <span
          aria-hidden
          className="absolute inset-0 animate-spin rounded-pil border-4 border-sidebar-accent border-t-brand motion-reduce:animate-none"
          style={{ animationDuration: '1.1s' }}
        />
        <Bot className="size-11 text-brand" aria-hidden />
      </span>
      <p className="text-h3 font-bold tracking-wide">Bheesa</p>
      <span className="sr-only">Memuat asisten Bheesa…</span>
    </div>
  );
}
