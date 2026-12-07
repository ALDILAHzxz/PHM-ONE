/**
 * BHS-03: wajah Bheesa sebagai SVG sebaris.
 *
 * Gambar akhir dari pemohon belum ada. Sampai gambar itu datang, lambang ini
 * dipakai supaya panel tidak lagi memakai ikon robot bawaan pustaka yang sama
 * dengan ikon lain di aplikasi. SVG, bukan berkas gambar: tajam di layar mana
 * pun, ikut tema terang/gelap lewat `currentColor`, dan tidak menambah
 * permintaan jaringan. Mengganti lambang ini nanti hanya mengubah satu berkas.
 */
import { cn } from '@/lib/cn';

export function AvatarBheesa({ className, judul }: { className?: string; judul?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      data-avatar-bheesa
      className={cn('shrink-0', className)}
      role={judul ? 'img' : undefined}
      aria-label={judul}
      aria-hidden={judul ? undefined : true}
      fill="none"
    >
      {/* Antena: menandai "asisten", bukan mesin produksi. */}
      <path d="M16 4.5V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.75" />
      <circle cx="16" cy="3.6" r="1.6" fill="currentColor" />
      {/* Kepala */}
      <rect x="5" y="7" width="22" height="18" rx="7" fill="currentColor" opacity="0.16" />
      <rect x="5" y="7" width="22" height="18" rx="7" stroke="currentColor" strokeWidth="1.8" />
      {/* Visor dan mata */}
      <rect x="9" y="12" width="14" height="7" rx="3.5" fill="currentColor" opacity="0.22" />
      <circle cx="12.8" cy="15.5" r="1.5" fill="currentColor" />
      <circle cx="19.2" cy="15.5" r="1.5" fill="currentColor" />
      {/* Garis senyum tipis */}
      <path d="M13 21.4c1.8 1.1 4.2 1.1 6 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}
