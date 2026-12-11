import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { fmtWaktu } from '@/lib/format';

/**
 * Teks umur laporan ("umur 7 hari") dengan tanggal pastinya di `title`.
 *
 * Revisi narasumber Des 2026: teks ini terlalu pudar. Warnanya satu token solid
 * `--text-meta` (7.30:1 di atas putih, sebelumnya 6.08:1) — tanpa `opacity`
 * apa pun — dan ukurannya mengikuti pemanggil, minimal 13 px (`text-meta` /
 * `text-th`). Teksnya sendiri TIDAK diubah: yang tampil adalah `children`.
 *
 * `nada="isi"` untuk tempat yang umurnya memang isi utama (kolom Aging, kotak
 * Aging di detail): warna teks isi dipertahankan, hanya `<time>`-nya ditambah.
 */
export function RelativeTime({
  iso,
  children,
  className,
  nada = 'meta',
  awalan = 'Dilaporkan',
}: {
  /** Instan acuan umur, ISO 8601 (mis. `reportedAt`). */
  iso: string;
  children: ReactNode;
  className?: string;
  nada?: 'meta' | 'isi';
  /** Kata di depan tanggal pada tooltip. */
  awalan?: string;
}) {
  return (
    <time
      dateTime={iso}
      title={`${awalan} ${fmtWaktu(iso)} WIB`}
      data-umur
      className={cn(nada === 'meta' && 'text-meta-fg', className)}
    >
      {children}
    </time>
  );
}
