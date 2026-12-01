'use client';

import Link from 'next/link';
import { Clock, Info as IkonInfo, ShieldCheck, TriangleAlert, Undo2, Users } from 'lucide-react';
import { useState } from 'react';
import type { BarisValidasi } from '@/lib/data/repositories/reports';
import { fmtWaktu } from '@/lib/format';
import { ALASAN_ESKALASI_LABEL } from '@/lib/report/status';
import { Galeri } from '../media/Galeri';
import { Badge, JenisBadge, OverdueBadge, PriorityBadge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Catatan, Info } from '../ui/Layout';
import { DialogTolak, DialogValidasi } from './DialogValidasi';

/** Kartu antrean (VAL-01). */
export function KartuValidasi({ r, dari, alasanTidakBisa }: { r: BarisValidasi; dari: string; alasanTidakBisa?: string }) {
  const [dialog, setDialog] = useState<'validasi' | 'tolak' | null>(null);
  return (
    <article className="kartu" data-validasi={r.reportNumber} aria-label={`Validasi ${r.reportNumber}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href={`/reports/${r.id}?from=${encodeURIComponent(dari)}`}
          data-detail
          prefetch={false}
          className="inline-flex min-h-11 items-center rounded font-mono text-body font-semibold text-primary underline-offset-2 hover:underline"
        >
          {r.reportNumber}
        </Link>
        <PriorityBadge priority={r.priority} />
        <JenisBadge jenis={r.jenis} />
        {r.overdue && <OverdueBadge />}
        {r.alasan && (
          <Badge nada="progress" icon={TriangleAlert} kapital={false}>
            {ALASAN_ESKALASI_LABEL[r.alasan]}
          </Badge>
        )}
      </div>
      <p className="mt-1 text-body font-medium">{r.description}</p>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-meta text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <Users className="size-4" aria-hidden /> PIC {[...r.picDepartments, ...r.picUsers.map((u) => u.name)].join(', ')}
        </span>
        <span className="inline-flex items-center gap-1">
          <Clock className="size-4" aria-hidden /> Diajukan {r.diajukanOleh}, {r.submittedForValidationAt ? fmtWaktu(r.submittedForValidationAt) : '–'}
        </span>
      </p>
      <div className="mt-4 grid gap-4 desktop:grid-cols-2">
        <dl className="space-y-3">
          <Info label="Root cause">{r.rootCause}</Info>
          <Info label="Tindakan">{r.actionDescription}</Info>
        </dl>
        <div className="grid grid-cols-2 gap-3">
          <Galeri kind="FOTO_BEFORE" media={r.media} nomor={r.reportNumber} ringkas />
          <Galeri kind="FOTO_AFTER" media={r.media} nomor={r.reportNumber} ringkas />
        </div>
      </div>
      {alasanTidakBisa ? (
        <div className="mt-4 border-t border-border pt-4">
          <Catatan icon={IkonInfo} nada="progress">
            {alasanTidakBisa}
          </Catatan>
        </div>
      ) : (
      <div className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row-reverse sm:justify-start">
        <Button icon={ShieldCheck} onClick={() => setDialog('validasi')}>
          Validasi Selesai
        </Button>
        <Button variant="danger" icon={Undo2} onClick={() => setDialog('tolak')}>
          Tolak
        </Button>
      </div>
      )}
      <DialogValidasi open={dialog === 'validasi'} onClose={() => setDialog(null)} r={r} />
      <DialogTolak open={dialog === 'tolak'} onClose={() => setDialog(null)} r={r} />
    </article>
  );
}
