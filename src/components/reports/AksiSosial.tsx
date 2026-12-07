'use client';

import { Archive, BellMinus, BellPlus, Heart, PencilLine, Share2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import { PRIORITIES } from '@/lib/constants';
import type { Opsi } from '@/lib/data/repositories/master';
import type { Priority } from '@/lib/types';
import { Button } from '../ui/Button';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { Card } from '../ui/Layout';
import { useToast } from '../ui/Toast';

interface Props {
  id: string;
  /** `version` laporan saat halaman dimuat; server menolak bila sudah berubah. */
  versi: number;
  ringkasan: string;
  apresiasi: { boleh: boolean; aktif: boolean; n: number };
  pic: { id: string; name: string; aktif: boolean }[];
  arsip: boolean;
  koreksi: {
    description: string;
    rootCause: string;
    actionDescription: string;
    /** CAPA (ALR-02): ikut bisa dikoreksi, kalau tidak Analysis memakai angka yang sudah diketahui salah. */
    correctiveAction: string;
    preventiveAction: string;
    priority: Priority;
    categoryId: string | null;
  } | null;
  kategori: Opsi[];
}

/** Bagikan, Apresiasi, Subscribe PIC, Arsip, Koreksi (DPR-DET-04/05, DPR-ARC-01, §5.1). */
export function AksiSosial({ id, versi, ringkasan, apresiasi, pic, arsip, koreksi, kategori }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [sibuk, setSibuk] = useState(false);
  const [dialog, setDialog] = useState<'arsip' | 'koreksi' | null>(null);
  const [k, setK] = useState(koreksi);
  const [alasan, setAlasan] = useState('');

  async function jalan(nama: Parameters<typeof panggilAksi>[0], isi: object, teks: (aktif: boolean) => string) {
    setSibuk(true);
    const h = await panggilAksi<{ aktif: boolean } | null>(nama, isi);
    setSibuk(false);
    toast(h.ok ? teks(Boolean(h.data?.aktif)) : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok) {
      setDialog(null);
      router.refresh();
    }
  }

  async function bagikan() {
    const url = `${window.location.origin}/reports/${id}`;
    const teks = `${ringkasan}\n${url}`;
    const hp = window.matchMedia('(pointer: coarse)').matches;
    try {
      if (hp && typeof navigator.share === 'function') {
        await navigator.share({ text: teks });
        return;
      }
      await navigator.clipboard.writeText(teks);
      toast('Tautan dan ringkasan disalin, siap ditempel');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      toast('Tidak bisa menyalin. Salin alamat dari bilah browser.', 'galat');
    }
  }

  return (
    <Card title="Bagikan & apresiasi" className="tanpa-cetak">
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" icon={Share2} onClick={bagikan}>
          Bagikan
        </Button>
        {apresiasi.boleh && (
          <Button
            variant={apresiasi.aktif ? 'outline-primary' : 'secondary'}
            size="sm"
            icon={Heart}
            aria-pressed={apresiasi.aktif}
            disabled={sibuk}
            onClick={() => jalan('reaction.toggle', { id }, (a) => (a ? 'Apresiasi diberikan' : 'Apresiasi dibatalkan'))}
          >
            {`Apresiasi (${apresiasi.n})`}
          </Button>
        )}
        {pic.map((p) => (
          <Button
            key={p.id}
            variant={p.aktif ? 'outline-primary' : 'secondary'}
            size="sm"
            icon={p.aktif ? BellMinus : BellPlus}
            aria-pressed={p.aktif}
            disabled={sibuk}
            onClick={() => jalan('subscription.toggle', { id, picUserId: p.id }, (a) => (a ? `Subscribe PIC ${p.name}` : `Berhenti subscribe ${p.name}`))}
          >
            {p.aktif ? `Berhenti subscribe ${p.name}` : `Subscribe PIC ${p.name}`}
          </Button>
        ))}
        {arsip && (
          <Button variant="secondary" size="sm" icon={Archive} onClick={() => setDialog('arsip')}>
            Arsipkan
          </Button>
        )}
        {koreksi && (
          <Button
            variant="secondary"
            size="sm"
            icon={PencilLine}
            onClick={() => {
              setK(koreksi);
              setAlasan('');
              setDialog('koreksi');
            }}
          >
            Koreksi Admin
          </Button>
        )}
      </div>
      {apresiasi.n > 0 && !apresiasi.boleh && <p className="mt-2 text-meta text-muted-foreground">{apresiasi.n} apresiasi</p>}

      <DialogKonfirmasi
        open={dialog === 'arsip'}
        onClose={() => setDialog(null)}
        title="Arsipkan laporan ini?"
        aksi={
          <Button icon={Archive} loading={sibuk} loadingText="Mengarsipkan…" onClick={() => jalan('report.archive', { id, versi }, () => 'Diarsipkan')}>
            Arsipkan
          </Button>
        }
      >
        <p>Laporan pindah ke Arsip. Isinya tetap bisa dibuka dan tetap dihitung di MPR.</p>
      </DialogKonfirmasi>

      <DialogKonfirmasi
        open={dialog === 'koreksi'}
        onClose={() => setDialog(null)}
        title="Koreksi laporan COMPLETED?"
        aksi={
          <Button
            icon={PencilLine}
            loading={sibuk}
            loadingText="Menyimpan…"
            disabled={alasan.trim().length < 3 || !k || k.description.trim().length < 10 || !k.actionDescription.trim()}
            onClick={() => jalan('report.correct', { id, versi, ...k, alasan }, () => 'Koreksi disimpan')}
          >
            Simpan Koreksi
          </Button>
        }
      >
        {k && (
          <div className="space-y-4">
            <p className="text-meta text-muted-foreground">Status tetap COMPLETED. Nilai lama dan baru tercatat di audit.</p>
            <Field id="k-desc" label="Deskripsi" wajib>
              <textarea id="k-desc" rows={3} className="kontrol" value={k.description} onChange={(e) => setK({ ...k, description: e.target.value })} />
            </Field>
            <Field id="k-root" label="Root cause">
              <textarea id="k-root" rows={2} className="kontrol" value={k.rootCause} onChange={(e) => setK({ ...k, rootCause: e.target.value })} />
            </Field>
            <Field id="k-act" label="Deskripsi tindakan" wajib>
              <textarea id="k-act" rows={2} className="kontrol" value={k.actionDescription} onChange={(e) => setK({ ...k, actionDescription: e.target.value })} />
            </Field>
            <Field id="k-kor" label="Tindakan korektif">
              <textarea id="k-kor" rows={2} className="kontrol" value={k.correctiveAction} onChange={(e) => setK({ ...k, correctiveAction: e.target.value })} />
            </Field>
            <Field id="k-pre" label="Tindakan preventif">
              <textarea id="k-pre" rows={2} className="kontrol" value={k.preventiveAction} onChange={(e) => setK({ ...k, preventiveAction: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="k-pri" label="Priority">
                <select id="k-pri" className="kontrol" value={k.priority} onChange={(e) => setK({ ...k, priority: e.target.value as Priority })}>
                  {PRIORITIES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </Field>
              <Field id="k-kat" label="Kategori">
                <select id="k-kat" className="kontrol" value={k.categoryId ?? ''} onChange={(e) => setK({ ...k, categoryId: e.target.value || null })}>
                  {/* FRM-03: kategori sekarang wajib. Pilihan kosong hanya untuk laporan lama yang memang belum punya. */}
                  {k.categoryId === null && <option value="">Tanpa kategori (laporan lama)</option>}
                  {kategori.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field id="k-alasan" label="Alasan koreksi" wajib>
              <input id="k-alasan" className="kontrol" value={alasan} onChange={(e) => setAlasan(e.target.value)} />
            </Field>
          </div>
        )}
      </DialogKonfirmasi>
    </Card>
  );
}
