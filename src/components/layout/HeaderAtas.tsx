'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { cn } from '@/lib/cn';
import { inisial } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { AngkaBadge } from '../ui/Badge';
import { TombolTema } from './TombolTema';
import { useTergulir } from './gulir';

/**
 * Header bergradasi merah tua→peach di atas konten (REV-A2, A6, A7, H1).
 *
 * Tingginya `--h-header` (72px) sama dengan blok logo di atas sidebar, jadi
 * garis bawah header dan garis bawah blok logo berada pada satu garis.
 *
 * Menempel di atas (`sticky top-0`) dan berubah jadi kaca begitu halaman
 * digulir lewat 8px: gradasi yang sama dengan alpha 0,86 plus `backdrop-filter`.
 * Yang berubah hanya latar dan bayangan, jadi tidak ada pergeseran tata letak.
 *
 * Isi kanan, dari kiri ke kanan: [mode terang/gelap] [notifikasi] [avatar].
 * Avatar paling pojok, notifikasi di tengah. Tombol sembunyikan sidebar tidak
 * lagi di sini: tempatnya di blok logo sidebar.
 */
export function HeaderAtas({
  user,
  judul,
  notifikasi,
  onBukaProfil,
}: {
  user: SessionUser;
  judul: string;
  notifikasi: number;
  onBukaProfil: () => void;
}) {
  const melayang = useTergulir();
  const kelasTombol =
    'inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol transition-colors hover:bg-header-hover focus-visible:outline-header-foreground';

  return (
    <header
      data-melayang={melayang ? '1' : '0'}
      className="tanpa-cetak grad-header header-melayang sticky top-0 z-nav hidden h-header items-center justify-between gap-3 border-b border-header-border bg-header px-4 text-header-foreground desktop:flex"
    >
      {/* Bukan <h1>: judul halaman yang sebenarnya ada di PageHeader. Dua h1
          dalam satu halaman menyulitkan pembaca layar. */}
      <p className="min-w-0 truncate text-h3 font-bold [text-shadow:0_1px_2px_rgba(20,27,77,0.28)]">{judul}</p>

      <div className="flex shrink-0 items-center gap-1">
        <TombolTema className={kelasTombol} />

        {/* Lonceng langsung membuka halaman notifikasi — tidak ada panel samping. */}
        <Link
          href="/notifikasi"
          data-tour="notifikasi"
          aria-label={`Notifikasi${notifikasi ? `, ${notifikasi} belum dibaca` : ''}`}
          title="Notifikasi"
          className={cn(kelasTombol, 'relative')}
        >
          <Bell className="size-5" aria-hidden />
          <AngkaBadge n={notifikasi} className="absolute right-1 top-1.5 ring-2 ring-header-chip" />
        </Link>

        <button
          type="button"
          onClick={onBukaProfil}
          aria-label={`Profil ${user.name}`}
          title="Profil"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-pil transition-colors hover:bg-header-hover focus-visible:outline-header-foreground"
        >
          <span
            aria-hidden
            className="inline-flex size-9 items-center justify-center rounded-pil bg-header-chip text-meta font-bold ring-1 ring-header-foreground/30"
          >
            {inisial(user.name)}
          </span>
        </button>
      </div>
    </header>
  );
}
