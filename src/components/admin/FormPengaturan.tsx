'use client';

import { CircleAlert, CircleCheck, PlugZap, Save } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import type { BeeshaSettings } from '@/lib/types';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Card, Catatan } from '../ui/Layout';
import { useToast } from '../ui/Toast';

export function FormPengaturan({ awal }: { awal: BeeshaSettings }) {
  const router = useRouter();
  const toast = useToast();
  const [v, setV] = useState(awal);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [hasil, setHasil] = useState<{ ok: boolean; pesan: string } | null>(null);
  const [sibuk, setSibuk] = useState<'simpan' | 'uji' | null>(null);

  async function jalan(apa: 'simpan' | 'uji') {
    setSibuk(apa);
    const h = await panggilAksi<{ ok: boolean; pesan: string } | null>(apa === 'simpan' ? 'admin.settings.save' : 'admin.settings.test', v);
    setSibuk(null);
    setGalat(h.ok ? {} : (h.fields ?? {}));
    if (!h.ok) return toast(h.error, 'galat');
    if (apa === 'uji') setHasil(h.data);
    else {
      toast('Disimpan');
      router.refresh();
    }
  }

  return (
    <Card>
      <div className="space-y-4">
        <Field id="s-webhook" label="URL webhook grup" galat={galat.webhookUrl} bantuan="Jangan memasukkan URL webhook sungguhan di prototipe. Contoh: https://contoh.example/webhook">
          <input id="s-webhook" className="kontrol" inputMode="url" value={v.webhookUrl} onChange={(e) => setV({ ...v, webhookUrl: e.target.value })} />
        </Field>
        <Field id="s-grup" label="Target grup" galat={galat.groupTarget}>
          <input id="s-grup" className="kontrol" value={v.groupTarget} onChange={(e) => setV({ ...v, groupTarget: e.target.value })} />
        </Field>
        <Field id="s-base" label="Base URL aplikasi" galat={galat.baseUrl}>
          <input id="s-base" className="kontrol" inputMode="url" value={v.baseUrl} onChange={(e) => setV({ ...v, baseUrl: e.target.value })} />
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
          <input type="checkbox" role="switch" className="size-5 accent-[var(--primary-solid)]" checked={v.kritisH2Jarwo} onChange={(e) => setV({ ...v, kritisH2Jarwo: e.target.checked })} />
          Item kritis H-2 dari Jarwo
        </label>
        {hasil && (
          <div role="status">
            <Catatan icon={hasil.ok ? CircleCheck : CircleAlert} nada={hasil.ok ? 'pending' : 'progress'}>
              {hasil.pesan}
            </Catatan>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button icon={Save} loading={sibuk === 'simpan'} loadingText="Menyimpan…" onClick={() => jalan('simpan')}>
            Simpan
          </Button>
          <Button variant="outline-primary" icon={PlugZap} loading={sibuk === 'uji'} loadingText="Menguji…" onClick={() => jalan('uji')}>
            Uji sambungan
          </Button>
        </div>
      </div>
    </Card>
  );
}
