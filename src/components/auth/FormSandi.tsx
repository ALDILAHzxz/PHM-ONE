'use client';

import { ArrowLeft, Eye, EyeOff, KeyRound } from 'lucide-react';
import { useState } from 'react';
import { kekuatanSandi, skemaGantiSandi } from '@/lib/auth/sandi-aturan';
import { panggilAksi } from '@/lib/client/api';
import { cn } from '@/lib/cn';
import { Button, ButtonLink, IconButton } from '../ui/Button';
import { Field } from '../ui/Field';
import { useToast } from '../ui/Toast';

type Kunci = 'lama' | 'baru' | 'konfirmasi';

export function FormSandi({ next, wajib }: { next: string; wajib: boolean }) {
  const toast = useToast();
  const [v, setV] = useState<Record<Kunci, string>>({ lama: '', baru: '', konfirmasi: '' });
  const [galat, setGalat] = useState<Partial<Record<Kunci, string>>>({});
  const [lihat, setLihat] = useState(false);
  const [proses, setProses] = useState(false);
  const k = kekuatanSandi(v.baru);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    const h = skemaGantiSandi.safeParse(v);
    if (!h.success) {
      const g: Partial<Record<Kunci, string>> = {};
      for (const i of h.error.issues) g[i.path[0] as Kunci] ??= i.message;
      setGalat(g);
      return;
    }
    setProses(true);
    setGalat({});
    const r = await panggilAksi('sandi.ganti', v);
    if (!r.ok) {
      setProses(false);
      setGalat(r.fields ?? { lama: r.error });
      return;
    }
    toast('Kata sandi diganti');
    setTimeout(() => window.location.assign(next), 1200);
  }

  const kolom = (id: Kunci, label: string, ac: string, bantuan?: string) => (
    <Field id={id} label={label} wajib galat={galat[id]} bantuan={bantuan}>
      <input
        id={id}
        type={lihat ? 'text' : 'password'}
        autoComplete={ac}
        className="kontrol"
        aria-invalid={Boolean(galat[id]) || undefined}
        value={v[id]}
        onChange={(e) => {
          setV({ ...v, [id]: e.target.value });
          setGalat({ ...galat, [id]: undefined });
        }}
      />
    </Field>
  );

  return (
    <form onSubmit={kirim} className="space-y-4" noValidate>
      <div className="flex items-center justify-end">
        <IconButton icon={lihat ? EyeOff : Eye} label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} onClick={() => setLihat((x) => !x)} />
      </div>
      {kolom('lama', 'Kata sandi lama', 'current-password')}
      {kolom('baru', 'Kata sandi baru', 'new-password', 'Minimal 8 karakter, memuat huruf dan angka.')}
      <div role="meter" aria-label="Kekuatan kata sandi" aria-valuemin={0} aria-valuemax={3} aria-valuenow={k.skor} aria-valuetext={k.label || 'Belum diisi'}>
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((n) => (
            <span
              key={n}
              className={cn('h-2 rounded-pil', k.skor >= n ? (k.skor === 1 ? 'bg-status-overdue' : k.skor === 2 ? 'bg-status-progress' : 'bg-status-completed') : 'bg-muted')}
            />
          ))}
        </div>
        <p className="mt-1 text-meta text-muted-foreground">Kekuatan: {k.label || '–'}</p>
      </div>
      {kolom('konfirmasi', 'Ulangi kata sandi baru', 'new-password')}
      <Button type="submit" size="lg" icon={KeyRound} full loading={proses} loadingText="Menyimpan…">
        Ganti Kata Sandi
      </Button>
      {!wajib && (
        <ButtonLink href={next} variant="secondary" icon={ArrowLeft} full>
          Kembali
        </ButtonLink>
      )}
    </form>
  );
}
