import { cn } from '@/lib/cn';

/**
 * Logo PT Putra Hatim Mandiri — satu-satunya sumber logo di aplikasi.
 *
 * Berkasnya ada di `public/brand/`:
 * - `logo-phm.svg`       warna asli (merah ≈ #E1232E, biru ≈ #40408F), untuk latar terang
 * - `logo-phm-white.svg` putih polos, untuk latar gelap dan watermark
 *
 * Mengganti logo cukup dengan menimpa berkas itu (nama sama); kode tidak perlu
 * berubah. Jangan diwarnai ulang lewat CSS, jangan di-stretch: lebar atau
 * tinggi diatur lewat `className`, sisi lainnya `auto` supaya proporsinya
 * tetap.
 *
 * `<img>` biasa dipakai sengaja: `next/image` menolak SVG kecuali
 * `dangerouslyAllowSVG` dinyalakan, dan SVG memang tidak perlu dioptimasi.
 *
 * `tile`: logo berwarna di atas kotak putih membulat. Dipakai di atas latar
 * gelap (sidebar navy, header merah) supaya warna aslinya tetap terbaca —
 * kotak putih itulah "latar terang"-nya.
 */
export function PhmLogo({
  variant = 'color',
  className,
  title = 'Logo PT Putra Hatim Mandiri',
  tile,
}: {
  variant?: 'color' | 'white';
  className?: string;
  title?: string;
  tile?: boolean;
}) {
  const src = variant === 'white' ? '/brand/logo-phm-white.svg' : '/brand/logo-phm.svg';
  const gambar = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={title}
      draggable={false}
      decoding="async"
      className={cn('block h-auto max-w-full shrink-0 select-none object-contain', tile ? 'w-[78%]' : className)}
    />
  );

  if (!tile) return gambar;

  return (
    <span className={cn('inline-flex shrink-0 items-center justify-center rounded-[12px] bg-white shadow-kartu', className)}>
      {gambar}
    </span>
  );
}
