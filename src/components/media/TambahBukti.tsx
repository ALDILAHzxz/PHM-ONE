'use client';

/**
 * FRM-07: menambah bukti Before setelah laporan dibuat.
 *
 * Di lapangan, laporan sering dibuat lebih dulu supaya masalahnya tercatat,
 * fotonya menyusul. Sebelum ini satu-satunya jalan adalah membuat laporan
 * ulang. Hak unggahnya tetap diputuskan server (`media.upload`); komponen ini
 * hanya tampil bila server mengizinkan.
 */
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import type { MediaKind } from '@/lib/types';
import { Catatan } from '../ui/Layout';
import { UnggahMedia, useUnggah } from './UnggahMedia';

export function TambahBukti({ reportId, kinds, sudahAda }: { reportId: string; kinds: MediaKind[]; sudahAda: Record<string, number> }) {
  const router = useRouter();
  const [galat, setGalat] = useState<string | null>(null);
  const unggah = useUnggah(async (media) => {
    const h = await panggilAksi('media.add', { reportId, media });
    setGalat(h.ok ? null : h.error);
    if (h.ok) router.refresh();
    return h.ok ? null : h.error;
  });

  return (
    <div className="tanpa-cetak space-y-4 border-t border-border pt-4">
      <p className="text-meta text-muted-foreground">Bukti Before boleh ditambahkan menyusul, selama laporan belum ditutup.</p>
      {kinds.map((k) => (
        <UnggahMedia key={k} kind={k} unggah={unggah} sudahAda={sudahAda[k] ?? 0} sembunyikanSelesai />
      ))}
      {galat && <Catatan nada="rejected">{galat}</Catatan>}
    </div>
  );
}
