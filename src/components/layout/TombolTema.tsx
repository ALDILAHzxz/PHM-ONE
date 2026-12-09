'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';

/**
 * Tombol ganti mode terang/gelap. Dipakai di header utama dan di header Bheesa
 * layar penuh, supaya keduanya memakai kunci penyimpanan dan animasi yang sama.
 */
export function TombolTema({ className }: { className?: string }) {
  const [gelap, setGelap] = useState(false);

  useEffect(() => {
    setGelap(document.documentElement.classList.contains('dark'));
  }, []);

  function ganti() {
    const next = !gelap;
    setGelap(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('phm-tema', next ? 'gelap' : 'terang');
    } catch {
      /* penyimpanan diblokir: tema tetap berlaku untuk sesi ini */
    }
  }

  return (
    <button
      type="button"
      onClick={ganti}
      aria-label={gelap ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
      title={gelap ? 'Mode terang' : 'Mode gelap'}
      className={cn('inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol transition-colors', className)}
    >
      <span className="relative block size-5">
        <Sun
          className={cn(
            'absolute inset-0 size-5 transition-all duration-300 motion-reduce:transition-none',
            gelap ? 'rotate-90 scale-50 opacity-0' : 'rotate-0 scale-100 opacity-100',
          )}
          aria-hidden
        />
        <Moon
          className={cn(
            'absolute inset-0 size-5 transition-all duration-300 motion-reduce:transition-none',
            gelap ? 'rotate-0 scale-100 opacity-100' : '-rotate-90 scale-50 opacity-0',
          )}
          aria-hidden
        />
      </span>
    </button>
  );
}
