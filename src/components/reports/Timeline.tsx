import { HISTORY_LABEL, ROLE_LABEL, STATUS_LABEL } from '@/lib/constants';
import { cn } from '@/lib/cn';
import { fmtWaktu } from '@/lib/format';
import type { ReportHistory } from '@/lib/types';
import { NADA_LATAR, STATUS_NADA, type NadaBadge } from '../ui/Badge';

function nada(h: ReportHistory): NadaBadge {
  if (h.action === 'REJECTED') return 'rejected';
  return h.toStatus ? STATUS_NADA[h.toStatus] : 'cancelled';
}

/** Riwayat (design.md §4.9). Pelaku selalu dari sesi. */
export function Timeline({ items }: { items: ReportHistory[] }) {
  return (
    <ol className="relative ml-1.5 space-y-5 border-l-2 border-border pl-5">
      {items.map((h) => (
        <li key={h.id} className="relative" data-riwayat={h.action}>
          <span className={cn('absolute -left-[1.69rem] top-1 size-3.5 rounded-pil border-2 border-card', NADA_LATAR[nada(h)])} aria-hidden />
          <p className="text-meta font-bold">{HISTORY_LABEL[h.action]}</p>
          {h.fromStatus && h.toStatus && (
            <p className="text-meta">
              {STATUS_LABEL[h.fromStatus]} → {STATUS_LABEL[h.toStatus]}
            </p>
          )}
          <p className="text-meta text-muted-foreground">
            {h.actorName} · {ROLE_LABEL[h.actorRole]}
          </p>
          <p className="angka-rata text-meta text-muted-foreground">
            <time dateTime={h.createdAt}>{fmtWaktu(h.createdAt)}</time>
          </p>
          {h.note && <p className="mt-1 whitespace-pre-line break-words rounded-kontrol bg-muted px-3 py-2 text-meta">{h.note}</p>}
        </li>
      ))}
    </ol>
  );
}
