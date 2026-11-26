'use client';

import { CirclePlus, MapPin } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import type { Opsi } from '@/lib/data/repositories/master';
import { Button, ButtonLink } from '../ui/Button';
import { Combobox } from '../ui/Combobox';
import { DialogKonfirmasi } from '../ui/Dialog';
import { Field } from '../ui/Field';
import { useToast } from '../ui/Toast';

export function AksiJarwo({ id, nomor, petakan, buat, departemen }: { id: string; nomor: string; petakan: boolean; buat: boolean; departemen: Opsi[] }) {
  const router = useRouter();
  const toast = useToast();
  const [buka, setBuka] = useState(false);
  const [dept, setDept] = useState(departemen.length === 1 ? departemen[0].value : '');
  const [sibuk, setSibuk] = useState(false);
  if (!petakan && !buat) return null;

  async function kirim() {
    setSibuk(true);
    const h = await panggilAksi('jarwo.map', { id, departmentId: dept });
    setSibuk(false);
    toast(h.ok ? 'Dipetakan' : h.error, h.ok ? 'sukses' : 'galat');
    if (h.ok || h.status === 409) {
      setBuka(false);
      router.refresh();
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {petakan && (
        <Button variant="outline-primary" size="sm" icon={MapPin} onClick={() => setBuka(true)}>
          Petakan
        </Button>
      )}
      {buat && (
        <ButtonLink href={`/reports/new?jarwo=${id}`} size="sm" variant="secondary" icon={CirclePlus} prefetch={false}>
          Buat DPR
        </ButtonLink>
      )}
      <DialogKonfirmasi
        open={buka}
        onClose={() => setBuka(false)}
        title={`Petakan ${nomor} ke departemen?`}
        aksi={
          <Button icon={MapPin} disabled={!dept} loading={sibuk} loadingText="Memetakan…" onClick={kirim}>
            Petakan
          </Button>
        }
      >
        {departemen.length === 1 ? (
          <p>
            Laporan ini akan menjadi tanggung jawab Departemen <strong>{departemen[0].label}</strong>.
          </p>
        ) : (
          <div className="min-h-64">
            <Field id={`dept-${id}`} label="Department" wajib>
              <Combobox id={`dept-${id}`} options={departemen} value={dept} onChange={setDept} placeholder="Cari departemen…" />
            </Field>
          </div>
        )}
      </DialogKonfirmasi>
    </div>
  );
}
