'use client';

import { ShieldCheck, Undo2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import type { ProblemReport } from '@/lib/types';
import { Button } from '../ui/Button';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { useToast } from '../ui/Toast';

type Lap = Pick<ProblemReport, 'id' | 'reportNumber' | 'description' | 'rootCause' | 'actionDescription' | 'version'>;

function useKirim(onClose: () => void) {
  const router = useRouter();
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);
  const kirim = async (nama: 'report.validate' | 'report.reject', isi: object, teks: string) => {
    setSibuk(true);
    const h = await panggilAksi(nama, isi);
    setSibuk(false);
    toast(h.ok ? teks : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok || h.status === 409) {
      onClose();
      router.refresh();
    }
  };
  return { sibuk, kirim };
}

/** VAL-02 */
export function DialogValidasi({ open, onClose, r }: { open: boolean; onClose: () => void; r: Lap }) {
  const [komentar, setKomentar] = useState('');
  const { sibuk, kirim } = useKirim(onClose);
  return (
    <DialogKonfirmasi
      open={open}
      onClose={onClose}
      title={`Validasi ${r.reportNumber} sebagai selesai?`}
      aksi={
        <Button icon={ShieldCheck} loading={sibuk} loadingText="Memvalidasi…" onClick={() => kirim('report.validate', { id: r.id, versi: r.version ?? 0, komentar }, 'Divalidasi')}>
          Validasi Selesai
        </Button>
      }
    >
      <Ringkas r={r} />
      <Field id="komentarValidasi" label="Komentar" bantuan="Opsional.">
        <textarea id="komentarValidasi" rows={2} className="kontrol" value={komentar} onChange={(e) => setKomentar(e.target.value)} />
      </Field>
    </DialogKonfirmasi>
  );
}

/** VAL-03: alasan wajib ≥ 10 karakter. */
export function DialogTolak({ open, onClose, r }: { open: boolean; onClose: () => void; r: Lap }) {
  const [komentar, setKomentar] = useState('');
  const { sibuk, kirim } = useKirim(onClose);
  const n = komentar.trim().length;
  return (
    <DialogKonfirmasi
      open={open}
      onClose={onClose}
      title={`Tolak penyelesaian ${r.reportNumber}?`}
      aksi={
        <Button
          variant="danger"
          icon={Undo2}
          disabled={n < 10}
          loading={sibuk}
          loadingText="Menolak…"
          onClick={() => kirim('report.reject', { id: r.id, versi: r.version ?? 0, komentar }, 'Ditolak, dikembalikan ke PIC')}
        >
          Tolak
        </Button>
      }
    >
      <Ringkas r={r} />
      <Field
        id="komentarTolak"
        label="Alasan penolakan"
        wajib
        galat={n > 0 && n < 10 ? `Alasan minimal 10 karakter (baru ${n}).` : undefined}
        bantuan="Minimal 10 karakter. PIC akan membaca alasan ini."
      >
        <textarea id="komentarTolak" rows={3} className="kontrol" value={komentar} onChange={(e) => setKomentar(e.target.value)} />
      </Field>
    </DialogKonfirmasi>
  );
}

function Ringkas({ r }: { r: Lap }) {
  return (
    <dl className="mb-4 space-y-2 rounded-kontrol bg-muted p-3 text-meta">
      <div>
        <dt className="text-muted-foreground">Masalah</dt>
        <dd>{r.description}</dd>
      </div>
      {r.rootCause && (
        <div>
          <dt className="text-muted-foreground">Root cause</dt>
          <dd>{r.rootCause}</dd>
        </div>
      )}
      <div>
        <dt className="text-muted-foreground">Tindakan</dt>
        <dd>{r.actionDescription || '–'}</dd>
      </div>
    </dl>
  );
}
