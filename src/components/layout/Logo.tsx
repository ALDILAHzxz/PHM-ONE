import Image from 'next/image';
import { cn } from '@/lib/cn';

/**
 * Logo resmi PHM, berkas `public/brand/logo-phm.png`.
 *
 * Berkas itu TURUNAN dari `public/brand/logo-phm-asli.png` lewat
 * `npm run brand:logo` — tidak pernah digambar ulang sebagai SVG, supaya
 * bentuk dan warnanya tidak bisa melenceng dari logo aslinya.
 *
 * `object-contain` dengan kotak berukuran tetap: logo tidak gepeng dan tidak
 * terpotong berapa pun rasio berkasnya.
 *
 * `tile`: logo diletakkan di atas kotak putih membulat. Wajib di atas latar
 * gelap (sidebar navy) — tanpa itu huruf "HM" birunya nyaris tidak terlihat.
 */
export function Logo({
  className,
  priority,
  tile,
}: {
  className?: string;
  priority?: boolean;
  tile?: boolean;
}) {
  const gambar = (
    <span className={cn('relative block shrink-0', tile ? 'size-[76%]' : className)}>
      <Image
        src="/brand/logo-phm.png"
        alt="Logo PT Putra Hatim Mandiri"
        fill
        sizes="128px"
        priority={priority}
        className="object-contain"
      />
    </span>
  );

  if (!tile) return gambar;

  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-[12px] bg-white shadow-kartu', className)}>
      {gambar}
    </span>
  );
}
