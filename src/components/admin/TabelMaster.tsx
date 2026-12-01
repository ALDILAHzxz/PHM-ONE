'use client';

import { Check, CircleCheck, CircleSlash, Pencil, Plus, Power, Trash2, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { MASTER_LABEL, type TipeMaster } from '@/lib/admin/validation';
import { panggilAksi } from '@/lib/client/api';
import type { BarisMaster } from '@/lib/data/repositories/admin';
import type { Opsi } from '@/lib/data/repositories/master';
import type { NamaAksi } from '@/lib/server/nama-aksi';
import { Badge } from '../ui/Badge';
import { Button, IconButton } from '../ui/Button';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

const labelInduk: Partial<Record<TipeMaster, string>> = { section: 'Department', location: 'Department', machine: 'Line / Area' };

/** ADM-01: tambah, ubah inline, aktif/nonaktif, hapus diblokir bila dipakai. */
export function TabelMaster({ tipe, rows, opsiInduk }: { tipe: TipeMaster; rows: BarisMaster[]; opsiInduk: Opsi[] | null }) {
  const router = useRouter();
  const toast = useToast();
  const [baru, setBaru] = useState('');
  const [indukBaru, setIndukBaru] = useState('');
  const [ubah, setUbah] = useState<{ id: string; name: string; induk: string } | null>(null);
  const [hapus, setHapus] = useState<BarisMaster | null>(null);
  const [sibuk, setSibuk] = useState(false);

  async function jalan(nama: NamaAksi, isi: object, teks: string) {
    setSibuk(true);
    const h = await panggilAksi(nama, { tipe, ...isi });
    setSibuk(false);
    toast(h.ok ? teks : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok) router.refresh();
    return h.ok;
  }

  /** Enter atau tombol Simpan. Bila gagal, isian tetap terbuka dengan nilai yang diketik. */
  async function simpanUbah(id: string) {
    if (!ubah) return;
    if (await jalan('admin.master.save', { id, name: ubah.name, induk: opsiInduk ? ubah.induk || null : undefined }, 'Disimpan')) setUbah(null);
  }

  const pilihInduk = (id: string, nilai: string, set: (v: string) => void) =>
    opsiInduk && (
      <select id={id} aria-label={labelInduk[tipe]} className="kontrol" value={nilai} onChange={(e) => set(e.target.value)}>
        <option value="">{tipe === 'section' ? 'Pilih department…' : 'Tanpa ' + labelInduk[tipe]}</option>
        {opsiInduk.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );

  return (
    <>
      <form
        className="kartu mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await jalan('admin.master.save', { name: baru, induk: opsiInduk ? indukBaru || null : undefined }, 'Ditambahkan')) setBaru('');
        }}
      >
        <Field id="nama-baru" label={`${MASTER_LABEL[tipe]} baru`} className={opsiInduk ? '' : 'sm:col-span-2'}>
          <input id="nama-baru" className="kontrol" value={baru} maxLength={60} onChange={(e) => setBaru(e.target.value)} />
        </Field>
        {opsiInduk && (
          <Field id="induk-baru" label={labelInduk[tipe] ?? ''}>
            {pilihInduk('induk-baru', indukBaru, setIndukBaru)}
          </Field>
        )}
        <Button type="submit" icon={Plus} className="min-h-12" loading={sibuk} loadingText="Menyimpan…" disabled={baru.trim().length < 2 || (tipe === 'section' && !indukBaru)}>
          Tambah
        </Button>
      </form>

      <ul data-daftar className="scroll-mt-20 divide-y divide-border overflow-hidden rounded-kartu border border-border bg-card shadow-kartu">
        {rows.map((r) =>
          ubah?.id === r.id ? (
            <li key={r.id} className="grid gap-2 bg-accent p-3 sm:grid-cols-[1fr_1fr_auto]">
              <input
                autoFocus
                aria-label={`Nama ${r.name}`}
                className="kontrol"
                value={ubah.name}
                maxLength={60}
                onChange={(e) => setUbah({ ...ubah, name: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setUbah(null);
                  if (e.key === 'Enter' && ubah.name.trim().length >= 2 && !sibuk) {
                    e.preventDefault();
                    void simpanUbah(r.id);
                  }
                }}
              />
              {pilihInduk(`induk-${r.id}`, ubah.induk, (induk) => setUbah({ ...ubah, induk })) ?? <span className="hidden sm:block" />}
              <div className="flex gap-2">
                <Button
                  icon={Check}
                  loading={sibuk}
                  disabled={ubah.name.trim().length < 2}
                  onClick={() => void simpanUbah(r.id)}
                >
                  Simpan
                </Button>
                <Button variant="secondary" icon={X} onClick={() => setUbah(null)}>
                  Batal
                </Button>
              </div>
            </li>
          ) : (
            <li key={r.id} data-master={r.name} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-body font-semibold">{r.name}</p>
                {opsiInduk && <p className="text-meta text-muted-foreground">{r.induk ?? `Tanpa ${labelInduk[tipe]}`}</p>}
              </div>
              <Badge nada={r.status === 'ACTIVE' ? 'completed' : 'cancelled'} icon={r.status === 'ACTIVE' ? CircleCheck : CircleSlash} kapital={false}>
                {r.status === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
              </Badge>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setUbah({ id: r.id, name: r.name, induk: r.indukId ?? '' })}>
                  Ubah
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Power}
                  onClick={() => jalan('admin.master.status', { id: r.id, status: r.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' }, r.status === 'ACTIVE' ? 'Dinonaktifkan' : 'Diaktifkan')}
                >
                  {r.status === 'ACTIVE' ? 'Nonaktifkan' : 'Aktifkan'}
                </Button>
                <IconButton icon={Trash2} label={`Hapus ${r.name}`} onClick={() => setHapus(r)} />
              </div>
            </li>
          ),
        )}
      </ul>

      <DialogKonfirmasi
        open={hapus !== null}
        onClose={() => setHapus(null)}
        title={`Hapus ${hapus?.name ?? ''}?`}
        aksi={
          <Button
            variant="danger"
            icon={Trash2}
            disabled={Boolean(hapus?.dipakai)}
            loading={sibuk}
            loadingText="Menghapus…"
            onClick={async () => {
              if (hapus && (await jalan('admin.master.delete', { id: hapus.id }, 'Dihapus'))) setHapus(null);
            }}
          >
            Hapus
          </Button>
        }
      >
        {hapus?.dipakai ? (
          <Catatan nada="rejected">Tidak bisa dihapus karena masih dipakai {hapus.dipakai}. Nonaktifkan saja.</Catatan>
        ) : (
          <p>Data ini belum dipakai. Setelah dihapus tidak bisa dikembalikan.</p>
        )}
      </DialogKonfirmasi>
    </>
  );
}
