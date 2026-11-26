'use client';

import { CircleCheck, CircleSlash, FileText, KeyRound, Lock, LockOpen, Pencil, Power, Save, UserPlus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { skemaPengguna } from '@/lib/admin/validation';
import { panggilAksi } from '@/lib/client/api';
import { ROLE_LABEL, ROLES } from '@/lib/constants';
import type { Opsi } from '@/lib/data/repositories/master';
import type { NamaAksi } from '@/lib/server/nama-aksi';
import type { Role, User } from '@/lib/types';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { DialogKonfirmasi, Dialog } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

type Baris = Pick<User, 'id' | 'nik' | 'name' | 'role' | 'departmentId' | 'canManagePo' | 'status'> & { departmentName: string };
interface Isi {
  id?: string;
  nik: string;
  name: string;
  role: Role | '';
  departmentId: string;
  canManagePo: boolean;
}
const KOSONG: Isi = { nik: '', name: '', role: '', departmentId: '', canManagePo: false };
const STATUS = {
  ACTIVE: { nada: 'completed', icon: CircleCheck, label: 'Aktif' },
  INACTIVE: { nada: 'cancelled', icon: CircleSlash, label: 'Nonaktif' },
  LOCKED: { nada: 'rejected', icon: Lock, label: 'Terkunci' },
} as const;

/** ADM-02 */
export function KelolaPengguna({ rows, departemen, sayaId, demo }: { rows: Baris[]; departemen: Opsi[]; sayaId: string; demo: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [isi, setIsi] = useState<Isi | null>(null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [konfirmasi, setKonfirmasi] = useState<{ u: Baris; jenis: 'status' | 'reset' } | null>(null);
  const [sandi, setSandi] = useState<{ nik: string; sandi: string } | null>(null);
  const [sibuk, setSibuk] = useState(false);

  const set = <K extends keyof Isi>(k: K, v: Isi[K]) =>
    setIsi((x) => {
      if (!x) return x;
      const n = { ...x, [k]: v };
      // Bawaan PRD §4.1: Leader/Kadept Purchasing mengelola PO.
      if (!x.id && (k === 'role' || k === 'departmentId')) n.canManagePo = n.departmentId === 'purchasing' && (n.role === 'LEADER' || n.role === 'KADEPT');
      return n;
    });

  async function jalan<T>(nama: NamaAksi, data: object, teks: string): Promise<T | null> {
    setSibuk(true);
    const h = await panggilAksi<T>(nama, data);
    setSibuk(false);
    if (!h.ok) {
      setGalat(h.fields ?? {});
      toast(h.error, 'galat');
      return null;
    }
    toast(teks);
    router.refresh();
    return h.data ?? ({} as T);
  }

  async function simpan() {
    const h = skemaPengguna.safeParse(isi);
    if (!h.success) {
      const g: Record<string, string> = {};
      for (const i of h.error.issues) g[String(i.path[0])] ??= i.message;
      setGalat(g);
      return;
    }
    const r = await jalan<{ sandi: string | null }>('admin.user.save', h.data, isi?.id ? 'Disimpan' : 'Pengguna ditambahkan');
    if (!r) return;
    if (r.sandi) setSandi({ nik: h.data.nik, sandi: r.sandi });
    setIsi(null);
  }

  return (
    <>
      <div className="mb-4">
        <Button
          icon={UserPlus}
          onClick={() => {
            setGalat({});
            setIsi(KOSONG);
          }}
        >
          Tambah Pengguna
        </Button>
      </div>
      <ul data-daftar className="scroll-mt-20 divide-y divide-border overflow-hidden rounded-kartu border border-border bg-card shadow-kartu">
        {rows.map((u) => {
          const s = STATUS[u.status];
          return (
            <li key={u.id} data-pengguna={u.nik} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-body font-semibold">
                  {u.name} <span className="ml-1 font-mono text-meta font-normal text-muted-foreground">{u.nik}</span>
                </p>
                <p className="text-meta text-muted-foreground">
                  {ROLE_LABEL[u.role]} · {u.departmentName}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {u.canManagePo && (
                  <Badge nada="open" icon={FileText} kapital={false}>
                    Kelola PO
                  </Badge>
                )}
                <Badge nada={s.nada} icon={s.icon} kapital={false}>
                  {s.label}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  icon={Pencil}
                  onClick={() => {
                    setGalat({});
                    setIsi({ id: u.id, nik: u.nik, name: u.name, role: u.role, departmentId: u.departmentId, canManagePo: u.canManagePo });
                  }}
                >
                  Ubah
                </Button>
                {u.status === 'LOCKED' && (
                  <Button size="sm" variant="secondary" icon={LockOpen} onClick={() => jalan('admin.user.unlock', { id: u.id }, 'Kunci dibuka')}>
                    Buka Kunci
                  </Button>
                )}
                <Button size="sm" variant="secondary" icon={KeyRound} onClick={() => setKonfirmasi({ u, jenis: 'reset' })}>
                  Reset Sandi
                </Button>
                {u.id !== sayaId && (
                  <Button size="sm" variant="secondary" icon={Power} onClick={() => setKonfirmasi({ u, jenis: 'status' })}>
                    {u.status === 'INACTIVE' ? 'Aktifkan' : 'Nonaktifkan'}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      <DialogKonfirmasi
        open={isi !== null}
        onClose={() => setIsi(null)}
        title={isi?.id ? 'Ubah pengguna' : 'Tambah pengguna'}
        aksi={
          <Button icon={Save} loading={sibuk} loadingText="Menyimpan…" onClick={simpan}>
            Simpan
          </Button>
        }
      >
        {isi && (
          <div className="space-y-4">
            <Field id="p-nik" label="NIK" wajib galat={galat.nik}>
              <input id="p-nik" className="kontrol uppercase" value={isi.nik} onChange={(e) => set('nik', e.target.value)} placeholder="PHM-KRY-016" />
            </Field>
            <Field id="p-name" label="Nama" wajib galat={galat.name}>
              <input id="p-name" className="kontrol" value={isi.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field id="p-role" label="Role" wajib galat={galat.role}>
              <select id="p-role" className="kontrol" value={isi.role} onChange={(e) => set('role', e.target.value as Role)}>
                <option value="">Pilih role…</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </select>
            </Field>
            <Field id="p-dept" label="Department" wajib galat={galat.departmentId}>
              <select id="p-dept" className="kontrol" value={isi.departmentId} onChange={(e) => set('departmentId', e.target.value)}>
                <option value="">Pilih department…</option>
                {departemen.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </Field>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
              <input type="checkbox" className="size-5 accent-[var(--primary-solid)]" checked={isi.canManagePo} onChange={(e) => set('canManagePo', e.target.checked)} />
              Boleh mengelola Purchase Order
            </label>
            {isi.id && <Catatan>Bila role, departemen, atau hak PO berubah, pengguna ini harus masuk ulang.</Catatan>}
          </div>
        )}
      </DialogKonfirmasi>

      <DialogKonfirmasi
        open={konfirmasi !== null}
        onClose={() => setKonfirmasi(null)}
        title={
          konfirmasi?.jenis === 'reset'
            ? `Reset kata sandi ${konfirmasi.u.name}?`
            : `${konfirmasi?.u.status === 'INACTIVE' ? 'Aktifkan' : 'Nonaktifkan'} ${konfirmasi?.u.name ?? ''}?`
        }
        aksi={
          konfirmasi?.jenis === 'reset' ? (
            <Button
              variant="danger"
              icon={KeyRound}
              loading={sibuk}
              onClick={async () => {
                const u = konfirmasi.u;
                const r = await jalan<{ sandi: string }>('admin.user.reset', { id: u.id }, 'Kata sandi direset');
                if (r) {
                  setKonfirmasi(null);
                  setSandi({ nik: u.nik, sandi: r.sandi });
                }
              }}
            >
              Reset Sandi
            </Button>
          ) : (
            <Button
              variant={konfirmasi?.u.status === 'INACTIVE' ? 'primary' : 'danger'}
              icon={Power}
              loading={sibuk}
              onClick={async () => {
                const u = konfirmasi!.u;
                const ke = u.status === 'INACTIVE' ? 'ACTIVE' : 'INACTIVE';
                if (await jalan('admin.user.status', { id: u.id, status: ke }, ke === 'ACTIVE' ? 'Diaktifkan' : 'Dinonaktifkan')) setKonfirmasi(null);
              }}
            >
              {konfirmasi?.u.status === 'INACTIVE' ? 'Aktifkan' : 'Nonaktifkan'}
            </Button>
          )
        }
      >
        <p>
          {konfirmasi?.jenis === 'reset'
            ? 'Kata sandi lama langsung tidak berlaku dan pengguna keluar dari semua perangkat.'
            : konfirmasi?.u.status === 'INACTIVE'
              ? 'Pengguna bisa masuk lagi.'
              : 'Pengguna langsung keluar dan tidak bisa masuk. Data laporannya tetap ada.'}
        </p>
      </DialogKonfirmasi>

      <Dialog open={sandi !== null} onClose={() => setSandi(null)} title="Kata sandi awal">
        <p>
          Sampaikan ke pengguna <strong className="font-mono">{sandi?.nik}</strong>. Kata sandi ini hanya tampil sekali.
        </p>
        <p className="my-4 select-all rounded-kontrol bg-muted px-4 py-3 text-center font-mono text-h2 font-bold" data-testid="sandi-awal">
          {sandi?.sandi}
        </p>
        <p className="text-meta text-muted-foreground">
          Pengguna wajib menggantinya saat pertama masuk{demo ? ' (kewajiban ini dinonaktifkan selama mode demo).' : '.'}
        </p>
        <Button full icon={CircleCheck} className="mt-4" onClick={() => setSandi(null)}>
          Sudah dicatat
        </Button>
      </Dialog>
    </>
  );
}
