'use client';

import Link from 'next/link';
import { Check, KeyRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { kelasTombol } from '../ui/Button';

type Teks = 'normal' | 'besar';

/**
 * Ukuran teks dan ganti kata sandi di laci Menu (UI-06).
 *
 * Tema TIDAK lagi di sini. Dulu ia ada, karena header HP belum punya tombol
 * temanya sendiri — tapi sesudah tombol itu dipasang di header (sejajar lonceng,
 * sama seperti desktop), dua kontrol untuk satu setelan justru menyesatkan:
 * pilihan di laci ini dibaca sekali saat terpasang, jadi ia tetap menyorot
 * "Terang" walau pengguna sudah menggelapkan tampilan lewat header. Sekarang
 * pembagiannya sama persis dengan desktop — tema di header, ukuran teks di laci.
 */
export function PengaturanTampilan({ onSandi }: { onSandi?: () => void }) {
  const path = usePathname();
  const [teks, setTeks] = useState<Teks>('normal');

  useEffect(() => {
    // Semua akses localStorage dibungkus: mode privat/penuh tidak boleh memecah halaman (FIX-13).
    try {
      setTeks(localStorage.getItem('phm-teks') === 'besar' ? 'besar' : 'normal');
    } catch {
      /* abaikan */
    }
  }, []);

  function ubah(u: Teks) {
    setTeks(u);
    document.documentElement.dataset.teks = u;
    try {
      localStorage.setItem('phm-teks', u);
    } catch {
      /* tetap diterapkan untuk halaman ini */
    }
  }

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="mb-1.5 text-formlabel font-semibold">Ukuran teks</legend>
        <div className="flex gap-2">
          {(
            [
              ['normal', 'Normal'],
              ['besar', 'Besar'],
            ] as [Teks, string][]
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              aria-pressed={teks === v}
              onClick={() => ubah(v)}
              className={cn(
                'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-kontrol border px-2 text-meta font-semibold',
                teks === v ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
              )}
            >
              {teks === v && <Check className="size-4 shrink-0" aria-hidden />}
              {l}
            </button>
          ))}
        </div>
      </fieldset>

      <Link href={`/ganti-sandi?next=${encodeURIComponent(path)}`} onClick={onSandi} className={kelasTombol('secondary', 'md', true)}>
        <KeyRound className="size-[18px]" aria-hidden />
        Ganti kata sandi
      </Link>
    </div>
  );
}
