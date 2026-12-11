import { ArrowDown, ArrowUp, Minus, OctagonAlert, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { PRIORITIES } from '@/lib/constants';
import type { Priority } from '@/lib/types';

/**
 * Satu-satunya tempat yang menentukan tampilan prioritas (revisi narasumber
 * Des 2026: "kontras dan warna lebih strong, animasi tipis saja").
 *
 * Tingkat yang ada di sistem: CRITICAL > HIGH > MEDIUM > LOW (`PRIORITIES`).
 * Terbaca tanpa warna: setiap tingkat punya ikon sendiri dan labelnya tertulis.
 * Warnanya hanya dari token `--prio-*` di globals.css — tidak ada warna
 * prioritas yang ditulis langsung di halaman.
 *
 * Nama kelas ditulis utuh (bukan dirangkai dari string) supaya Tailwind
 * menemukannya saat memindai berkas dan tidak membuangnya dari CSS.
 */
export const PRIORITAS_IKON: Record<Priority, LucideIcon> = {
  CRITICAL: OctagonAlert,
  HIGH: ArrowUp,
  MEDIUM: Minus,
  LOW: ArrowDown,
};

const KELAS_BADGE: Record<Priority, string> = {
  CRITICAL: 'prio-badge prio-badge--critical',
  HIGH: 'prio-badge prio-badge--high',
  MEDIUM: 'prio-badge prio-badge--medium',
  LOW: 'prio-badge prio-badge--low',
};

const KELAS_TINTA: Record<Priority, string> = {
  CRITICAL: 'prio-ink--critical',
  HIGH: 'prio-ink--high',
  MEDIUM: 'prio-ink--medium',
  LOW: 'prio-ink--low',
};

export const isPriority = (v: string): v is Priority => (PRIORITIES as string[]).includes(v);

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  const Ikon = PRIORITAS_IKON[priority];
  return (
    <span className={cn(KELAS_BADGE[priority], className)} data-prioritas={priority}>
      <Ikon className="size-3.5 shrink-0" strokeWidth={2.75} aria-hidden />
      {priority}
      {/* Titik denyut hanya di CRITICAL; mati sendiri saat gerak dikurangi. */}
      {priority === 'CRITICAL' && <span className="prio-dot ml-0.5" aria-hidden />}
    </span>
  );
}

/**
 * Ikon prioritas berwarna untuk dipakai di atas kartu — pilihan filter dan
 * tombol pilihan di form — tempat badge solid akan terlalu ramai.
 */
export function TandaPrioritas({ priority, className }: { priority: Priority; className?: string }) {
  const Ikon = PRIORITAS_IKON[priority];
  return <Ikon className={cn('size-4 shrink-0', KELAS_TINTA[priority], className)} strokeWidth={2.75} aria-hidden />;
}
