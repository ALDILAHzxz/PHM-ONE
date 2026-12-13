'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { submittedLabel } from '@/lib/date/days';
import { fmtWaktu } from '@/lib/format';

/**
 * Waktu relatif sebuah laporan dalam `<time>`, dengan tanggal lengkapnya di `title`.
 *
 * Tanpa `children` (revisi tahap 2, 1a): menampilkan `submittedLabel(iso, sekarang)`
 * — "Disubmit hari ini", "Disubmit kemarin", "Disubmit 9 hari yang lalu" — dari
 * tanggal laporan DIBUAT, dalam hari kalender WIB. Dipakai di semua kartu laporan.
 *
 * Dengan `children`: teksnya milik pemanggil. Dipakai kolom/kotak Aging, yang
 * tetap memakai fungsi aging lama (`agingHari`) — sengaja tidak disentuh.
 *
 * Label relatif bergantung pada jam, jadi server dan browser bisa berbeda
 * (tengah malam, atau jam browser yang dikunci di tes). Render pertama memakai
 * jam masing-masing dengan `suppressHydrationWarning`; setelah terpasang,
 * elemen dipasang ulang (kunci berganti) dengan jam browser, sehingga teks
 * akhir selalu mengikuti jam pengguna, bukan sisa render server.
 *
 * Warna: satu token solid `--text-meta` (`text-meta-fg`), tanpa `opacity`.
 * `nada="isi"` mempertahankan warna teks isi untuk tempat yang angkanya isi utama.
 */
export function RelativeTime({
  iso,
  children,
  className,
  nada = 'meta',
  awalan,
}: {
  /** Instan acuan, ISO 8601. Untuk label "Disubmit" ini `createdAt`. */
  iso: string;
  children?: ReactNode;
  className?: string;
  nada?: 'meta' | 'isi';
  /** Kata di depan tanggal pada tooltip. Bawaan: "Disubmit" atau "Dilaporkan". */
  awalan?: string;
}) {
  const relatif = children === undefined;
  const [sekarang, setSekarang] = useState<number | null>(null);
  useEffect(() => {
    if (!relatif) return;
    setSekarang(Date.now());
    // Label berganti tepat tengah malam; per menit sudah cukup teliti.
    const t = setInterval(() => setSekarang(Date.now()), 60_000);
    return () => clearInterval(t);
  }, [relatif]);

  return (
    <time
      key={relatif && sekarang !== null ? 'klien' : 'awal'}
      dateTime={iso}
      title={`${awalan ?? (relatif ? 'Disubmit' : 'Dilaporkan')} ${fmtWaktu(iso)} WIB`}
      data-umur
      suppressHydrationWarning={relatif}
      className={cn(nada === 'meta' && 'text-meta-fg', className)}
    >
      {relatif ? submittedLabel(iso, sekarang ?? Date.now()) : children}
    </time>
  );
}
