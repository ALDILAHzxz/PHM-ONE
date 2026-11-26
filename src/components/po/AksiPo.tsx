'use client';

import { Ban, CircleCheck, Handshake, Send, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { PO_STATUS_LABEL } from '@/lib/constants';
import { PO_TRANSISI } from '@/lib/po/validation';
import type { PurchaseOrder } from '@/lib/types';
import { Button } from '../ui/Button';
import { DialogKonfirmasi } from '../ui/Dialog';
import { useToast } from '../ui/Toast';

const AKSI: Record<Exclude<PurchaseOrder['status'], 'DRAFT'>, { label: string; icon: LucideIcon }> = {
  DIKIRIM: { label: 'Terbitkan PO', icon: Send },
  DIKONFIRMASI: { label: 'Tandai Dikonfirmasi', icon: Handshake },
  SELESAI: { label: 'Tandai Selesai', icon: CircleCheck },
  DIBATALKAN: { label: 'Batalkan PO', icon: Ban },
};

export function AksiPo({ id, nomor, status }: { id: string; nomor: string; status: PurchaseOrder['status'] }) {
  const router = useRouter();
  const toast = useToast();
  const [ke, setKe] = useState<keyof typeof AKSI | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const pilihan = PO_TRANSISI[status] as (keyof typeof AKSI)[];
  if (pilihan.length === 0) return null;

  async function kirim() {
    setSibuk(true);
    const h = await panggilAksi('po.status', { id, status: ke });
    setSibuk(false);
    toast(h.ok ? `Status menjadi ${PO_STATUS_LABEL[ke!]}` : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok || h.status === 409) {
      setKe(null);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {pilihan.map((s) => (
        <Button key={s} variant={s === 'DIBATALKAN' ? 'danger' : 'primary'} icon={AKSI[s].icon} onClick={() => setKe(s)}>
          {AKSI[s].label}
        </Button>
      ))}
      <DialogKonfirmasi
        open={ke !== null}
        onClose={() => setKe(null)}
        title={ke ? `${AKSI[ke].label}: ${nomor}?` : ''}
        aksi={
          ke && (
            <Button variant={ke === 'DIBATALKAN' ? 'danger' : 'primary'} icon={AKSI[ke].icon} loading={sibuk} loadingText="Menyimpan…" onClick={kirim}>
              {AKSI[ke].label}
            </Button>
          )
        }
      >
        <p>
          Status berubah dari <strong>{PO_STATUS_LABEL[status]}</strong> menjadi <strong>{ke && PO_STATUS_LABEL[ke]}</strong>.
          {ke === 'DIKIRIM' && ' Pengelola PO dan Pimpinan akan diberi tahu. Surat tidak benar-benar dikirim ke mitra (simulasi).'}
          {ke === 'DIBATALKAN' && ' PO yang dibatalkan tidak bisa dibuka lagi.'}
        </p>
      </DialogKonfirmasi>
    </div>
  );
}
