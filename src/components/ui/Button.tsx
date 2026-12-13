import Link from 'next/link';
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react';
import { LoaderCircle, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export type VarianTombol = 'primary' | 'secondary' | 'outline-primary' | 'outline-danger' | 'danger' | 'ghost';
export type UkuranTombol = 'sm' | 'md' | 'lg';

const VARIAN: Record<VarianTombol, string> = {
  primary: 'grad-primer text-primary-foreground hover:brightness-110 active:brightness-95',
  secondary: 'border border-border bg-card text-foreground hover:bg-muted active:bg-border',
  'outline-primary': 'border-[1.5px] border-primary bg-card text-primary hover:bg-accent active:bg-accent',
  /** Aksi merusak yang bukan aksi utama (mis. Batalkan laporan): garis merah, teks 6.37:1 / 6.70:1 gelap. */
  'outline-danger': 'border-[1.5px] border-brand-strong bg-card text-brand-strong hover:bg-accent active:bg-accent',
  danger: 'grad-bahaya text-primary-foreground hover:brightness-110 active:brightness-95',
  ghost: 'text-primary hover:bg-accent active:bg-accent',
};

const UKURAN: Record<UkuranTombol, string> = {
  sm: 'min-h-11 px-3 text-meta desktop:min-h-9',
  md: 'min-h-11 px-4 text-formlabel',
  lg: 'min-h-[3.25rem] px-5 text-body',
};

export function kelasTombol(varian: VarianTombol = 'primary', ukuran: UkuranTombol = 'md', penuh = false) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-kontrol text-center font-semibold transition-colors',
    'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50',
    VARIAN[varian],
    UKURAN[ukuran],
    penuh && 'w-full',
  );
}

interface Umum {
  variant?: VarianTombol;
  size?: UkuranTombol;
  icon?: LucideIcon;
  full?: boolean;
}

export function Button({
  variant,
  size,
  icon: Icon,
  full,
  loading,
  loadingText,
  className,
  children,
  disabled,
  type = 'button',
  ...rest
}: Umum & { loading?: boolean; loadingText?: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(kelasTombol(variant, size, full), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <LoaderCircle className="size-[18px] shrink-0 animate-spin" aria-hidden />
      ) : (
        Icon && <Icon className="size-[18px] shrink-0" aria-hidden />
      )}
      <span>{loading && loadingText ? loadingText : children}</span>
    </button>
  );
}

export function ButtonLink({
  variant,
  size,
  icon: Icon,
  full,
  className,
  children,
  ...rest
}: Umum & ComponentProps<typeof Link>) {
  return (
    <Link className={cn(kelasTombol(variant, size, full), className)} {...rest}>
      {Icon && <Icon className="size-[18px] shrink-0" aria-hidden />}
      <span>{children}</span>
    </Link>
  );
}

/** Hanya untuk ×, ⋯, 🔔, dan kontrol sejenis. Wajib `label`. */
export function IconButton({
  icon: Icon,
  label,
  className,
  badge,
  ...rest
}: { icon: LucideIcon; label: string; badge?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'relative inline-flex size-11 shrink-0 items-center justify-center rounded-kontrol text-foreground transition-colors hover:bg-muted',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      <Icon className="size-5" aria-hidden />
      {badge}
    </button>
  );
}

/** Teks alasan di bawah tombol nonaktif (design.md §4.1). */
/**
 * Alasan tombol dinonaktifkan. `satuBaris` dipakai di bar aksi yang menempel
 * di bawah layar HP (FRM-04): di sana tinggi bar harus tetap satu baris, dan
 * teks utuhnya tetap tersedia lewat `judul` serta di badan halaman.
 */
export function AlasanNonaktif({ children, onClick, id, satuBaris, judul }: {
  children: ReactNode; onClick?: () => void; id?: string; satuBaris?: boolean; judul?: string;
}) {
  if (onClick)
    return (
      <button
        type="button"
        id={id}
        title={judul}
        onClick={onClick}
        className={cn(
          'w-full rounded-kontrol text-left text-meta font-semibold text-brand-strong underline underline-offset-2',
          satuBaris ? 'block truncate' : 'min-h-11',
        )}
      >
        {children}
      </button>
    );
  return (
    <p id={id} title={judul} className={cn('text-meta text-muted-foreground', satuBaris && 'truncate')}>
      {children}
    </p>
  );
}
