'use client';

import type { ReactNode } from 'react';
import { useQuery } from '@/lib/client/url';
import { Dialog } from '../ui/Dialog';

/** Panel klasifikasi (NAV-02): buka/tutup lewat URL `?panel=`. */
export function PanelSamping({ judul, children }: { judul: ReactNode; children: ReactNode }) {
  const { ubah } = useQuery();
  return (
    <Dialog open bentuk="panel" title={judul} onClose={() => ubah({ panel: null, pp: null }, { tetapHalaman: true })}>
      {children}
    </Dialog>
  );
}
