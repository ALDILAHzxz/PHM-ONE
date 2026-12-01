'use client';

import Link from 'next/link';
import { Check, KeyRound } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { kelasTombol } from '../ui/Button';

type Tema = 'terang' | 'gelap';
type Teks = 'normal' | 'besar';

export function terapkanTampilan(tema: Tema, teks: Teks) {
  const gelap = tema === 'gelap';
  document.documentElement.classList.toggle('dark', gelap);
  document.documentElement.dataset.teks = teks;
}

/** Ukuran teks & tema, disimpan per perangkat (UI-06). */
export function PengaturanTampilan({ onSandi }: { onSandi?: () => void }) {
  const path = usePathname();
  const [tema, setTema] = useState<Tema>('terang');
  const [teks, setTeks] = useState<Teks>('normal');

  useEffect(() => {
    // Semua akses localStorage dibungkus: mode privat/penuh tidak boleh memecah halaman (FIX-13).
    try {
      const t = localStorage.getItem('phm-tema');
      if (t !== 'terang' && t !== 'gelap') localStorage.setItem('phm-tema', 'terang');
      setTema(t === 'gelap' ? 'gelap' : 'terang');
      setTeks(localStorage.getItem('phm-teks') === 'besar' ? 'besar' : 'normal');
    } catch {
      /* abaikan */
    }
  }, []);

  function ubah(t: Tema, u: Teks) {
    setTema(t);
    setTeks(u);
    try {
      localStorage.setItem('phm-tema', t);
      localStorage.setItem('phm-teks', u);
    } catch {
      /* tetap diterapkan untuk halaman ini */
    }
    terapkanTampilan(t, u);
  }

  return (
    <div className="space-y-4">
      <Pilihan
        label="Ukuran teks"
        nilai={teks}
        opsi={[
          ['normal', 'Normal'],
          ['besar', 'Besar'],
        ]}
        onPilih={(v) => ubah(tema, v)}
      />
      <Pilihan
        label="Tema"
        nilai={tema}
        opsi={[
          ['terang', 'Terang'],
          ['gelap', 'Gelap'],
        ]}
        onPilih={(v) => ubah(v, teks)}
      />
      <Link href={`/ganti-sandi?next=${encodeURIComponent(path)}`} onClick={onSandi} className={kelasTombol('secondary', 'md', true)}>
        <KeyRound className="size-[18px]" aria-hidden />
        Ganti kata sandi
      </Link>
    </div>
  );
}

function Pilihan<T extends string>({ label, nilai, opsi, onPilih }: { label: string; nilai: T; opsi: [T, string][]; onPilih: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-formlabel font-semibold">{label}</legend>
      <div className="flex gap-2">
        {opsi.map(([v, l]) => (
          <button
            key={v}
            type="button"
            aria-pressed={nilai === v}
            onClick={() => onPilih(v)}
            className={cn(
              'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-kontrol border px-2 text-meta font-semibold',
              nilai === v ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
            )}
          >
            {nilai === v && <Check className="size-4 shrink-0" aria-hidden />}
            {l}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
