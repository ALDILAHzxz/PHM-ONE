import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  CircleCheck,
  CircleDot,
  CircleSlash,
  FileText,
  Flame,
  Lightbulb,
  Loader,
  Lock,
  PauseCircle,
  Send,
  ShieldQuestion,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { PO_STATUS_LABEL, STATUS_LABEL } from '@/lib/constants';
import { cn } from '@/lib/cn';
import type { JenisLaporan, Priority, PurchaseOrder, ReportStatus } from '@/lib/types';

export type NadaBadge = 'open' | 'progress' | 'waiting' | 'pending' | 'completed' | 'cancelled' | 'rejected' | 'overdue';

const NADA: Record<NadaBadge, string> = {
  open: 'bg-status-open-soft text-status-open-strong',
  progress: 'bg-status-progress-soft text-status-progress-strong',
  waiting: 'bg-status-waiting-soft text-status-waiting-strong',
  pending: 'bg-status-pending-soft text-status-pending-strong',
  completed: 'bg-status-completed-soft text-status-completed-strong',
  cancelled: 'bg-status-cancelled-soft text-status-cancelled-strong',
  rejected: 'bg-status-rejected-soft text-status-rejected-strong',
  overdue: 'bg-status-overdue-soft text-status-overdue-strong',
};

export const STATUS_NADA: Record<ReportStatus, NadaBadge> = {
  OPEN: 'open',
  ON_PROGRESS: 'progress',
  WAITING: 'waiting',
  PENDING_VALIDATION: 'pending',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

export const STATUS_IKON: Record<ReportStatus, LucideIcon> = {
  OPEN: CircleDot,
  ON_PROGRESS: Loader,
  WAITING: PauseCircle,
  PENDING_VALIDATION: ShieldQuestion,
  COMPLETED: CircleCheck,
  CANCELLED: CircleSlash,
};

/** Kelas warna titik/garis/latar grafik per nada. */
export const NADA_LATAR: Record<NadaBadge, string> = {
  open: 'bg-status-open',
  progress: 'bg-status-progress',
  waiting: 'bg-status-waiting',
  pending: 'bg-status-pending',
  completed: 'bg-status-completed',
  cancelled: 'bg-status-cancelled',
  rejected: 'bg-status-rejected',
  overdue: 'bg-status-overdue',
};

/** Latar lembut untuk lingkaran ikon KPI (REV-B1); memakai token `-soft`. */
export const NADA_SOFT: Record<NadaBadge, string> = {
  open: 'bg-status-open-soft',
  progress: 'bg-status-progress-soft',
  waiting: 'bg-status-waiting-soft',
  pending: 'bg-status-pending-soft',
  completed: 'bg-status-completed-soft',
  cancelled: 'bg-status-cancelled-soft',
  rejected: 'bg-status-rejected-soft',
  overdue: 'bg-status-overdue-soft',
};

/**
 * Nada kartu KPI = nada status + tiga nada yang BUKAN status: `total` (angka
 * keseluruhan), `hariini` dan `bulanini` (potongan waktu).
 *
 * Dipisah dari `NadaBadge` dengan sengaja: ketiganya tidak pernah menjadi
 * lencana status dan tidak punya pasangan `--status-*-soft/-strong`. Sebelum
 * ini ketiganya tidak punya nada sama sekali, jadi jatuh ke `--grad-primer`
 * dan tiga kartu terlihat sewarna (REV-H2).
 */
export type NadaKpi = NadaBadge | 'total' | 'hariini' | 'bulanini';

/**
 * Kelas gradasi untuk badge ikon (kartu KPI). Nilai gradasinya ada di
 * globals.css (`--grad-*`); di sini hanya nama kelasnya, supaya Tailwind tetap
 * bisa memindai kelas yang dipakai.
 */
export const NADA_GRAD: Record<NadaKpi, string> = {
  total: 'nada-total',
  open: 'nada-open',
  progress: 'nada-progress',
  waiting: 'nada-waiting',
  pending: 'nada-pending',
  completed: 'nada-completed',
  cancelled: 'nada-cancelled',
  rejected: 'nada-rejected',
  overdue: 'nada-overdue',
  hariini: 'nada-hariini',
  bulanini: 'nada-bulanini',
};

export const NADA_TEKS: Record<NadaBadge, string> = {
  open: 'text-status-open-strong',
  progress: 'text-status-progress-strong',
  waiting: 'text-status-waiting-strong',
  pending: 'text-status-pending-strong',
  completed: 'text-status-completed-strong',
  cancelled: 'text-status-cancelled-strong',
  rejected: 'text-status-rejected-strong',
  overdue: 'text-status-overdue-strong',
};

export function Badge({
  nada,
  icon: Icon,
  children,
  className,
  kapital = true,
}: {
  nada: NadaBadge;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
  kapital?: boolean;
}) {
  return (
    <span
      className={cn(
        'inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-pil px-2.5 text-badge font-semibold',
        kapital && 'uppercase',
        NADA[nada],
        className,
      )}
    >
      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: ReportStatus }) {
  return (
    <Badge nada={STATUS_NADA[status]} icon={STATUS_IKON[status]}>
      {STATUS_LABEL[status]}
    </Badge>
  );
}

export function OverdueBadge() {
  return (
    <Badge nada="overdue" icon={AlarmClock}>
      OVERDUE
    </Badge>
  );
}

export function DitolakBadge() {
  return (
    <Badge nada="rejected" icon={Undo2}>
      DITOLAK KADEPT
    </Badge>
  );
}

/** Status asli + badge turunan (design.md §4.3). */
export function StatusLengkap({
  status,
  overdue,
  ditolak,
  className,
}: {
  status: ReportStatus;
  overdue?: boolean;
  ditolak?: boolean;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      <StatusBadge status={status} />
      {ditolak && <DitolakBadge />}
      {overdue && <OverdueBadge />}
    </span>
  );
}

const PRIORITAS: Record<Priority, { nada: NadaBadge; icon?: LucideIcon }> = {
  CRITICAL: { nada: 'overdue', icon: Flame },
  HIGH: { nada: 'progress', icon: ArrowUp },
  MEDIUM: { nada: 'open' },
  LOW: { nada: 'cancelled', icon: ArrowDown },
};

export function PriorityBadge({ priority }: { priority: Priority }) {
  return <Badge {...PRIORITAS[priority]}>{priority}</Badge>;
}

export function JenisBadge({ jenis }: { jenis: JenisLaporan }) {
  return jenis === 'IMPROVEMENT' ? (
    <Badge nada="completed" icon={Lightbulb} kapital={false}>
      Improvement
    </Badge>
  ) : (
    <Badge nada="cancelled" icon={FileText} kapital={false}>
      Masalah
    </Badge>
  );
}

const PO_NADA: Record<PurchaseOrder['status'], { nada: NadaBadge; icon: LucideIcon }> = {
  DRAFT: { nada: 'cancelled', icon: FileText },
  DIKIRIM: { nada: 'open', icon: Send },
  DIKONFIRMASI: { nada: 'pending', icon: ShieldQuestion },
  SELESAI: { nada: 'completed', icon: CircleCheck },
  DIBATALKAN: { nada: 'rejected', icon: CircleSlash },
};

export function PoBadge({ status }: { status: PurchaseOrder['status'] }) {
  return <Badge {...PO_NADA[status]}>{PO_STATUS_LABEL[status]}</Badge>;
}

export function ChipTerkunci({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-pil border border-border bg-muted px-3 text-meta font-semibold text-foreground">
      <Lock className="size-3.5 text-muted-foreground" aria-hidden />
      {children}
      <span className="sr-only">(terkunci, ditetapkan Admin)</span>
    </span>
  );
}

export function AngkaBadge({ n, className }: { n: number; className?: string }) {
  if (n <= 0) return null;
  return (
    <span
      className={cn(
        'angka-rata inline-flex h-5 min-w-5 items-center justify-center rounded-pil bg-brand px-1.5 text-badge font-bold text-primary-foreground',
        className,
      )}
    >
      {n > 99 ? '99+' : n}
    </span>
  );
}
