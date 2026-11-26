'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useQuery } from '@/lib/client/url';
import { fmtBulan, tambahBulan } from '@/lib/format';
import { IconButton } from '../ui/Button';

export function KontrolBulan({ bulan, maks, pilihan }: { bulan: string; maks: string; pilihan: string[] }) {
  const { ubah } = useQuery();
  const ke = (b: string) => ubah({ bulan: b === maks ? null : b, panel: null, pp: null });
  return (
    <div className="flex items-center gap-1" role="group" aria-label="Bulan">
      <IconButton icon={ChevronLeft} label="Bulan sebelumnya" className="border border-border bg-card" onClick={() => ke(tambahBulan(bulan, -1))} />
      <label className="min-w-0 flex-1 sm:flex-none">
        <span className="sr-only">Bulan</span>
        <select className="kontrol font-semibold sm:w-52" value={bulan} onChange={(e) => ke(e.target.value)}>
          {[...new Set([bulan, ...pilihan])].sort().reverse().map((b) => (
            <option key={b} value={b}>
              {fmtBulan(b)}
            </option>
          ))}
        </select>
      </label>
      <IconButton icon={ChevronRight} label="Bulan berikutnya" className="border border-border bg-card" disabled={bulan >= maks} onClick={() => ke(tambahBulan(bulan, 1))} />
    </div>
  );
}
