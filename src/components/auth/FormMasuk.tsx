'use client';

import { ChevronDown, CircleAlert, Eye, EyeOff, Info, LogIn } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '../ui/Button';
import { Field } from '../ui/Field';
import { Catatan } from '../ui/Layout';

interface Akun {
  nik: string;
  nama: string;
  role: string;
  dept: string;
}

export function FormMasuk({ next, alasan, akun, sandiDemo }: { next: string; alasan: string; akun: Akun[]; sandiDemo: string }) {
  const [nik, setNik] = useState('');
  const [sandi, setSandi] = useState('');
  const [ingat, setIngat] = useState(false);
  const [lihat, setLihat] = useState(false);
  const [lupa, setLupa] = useState(false);
  const [galat, setGalat] = useState('');
  const [proses, setProses] = useState(false);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (!nik.trim() || !sandi) {
      setGalat('Isi NIK dan kata sandi.');
      return;
    }
    setProses(true);
    setGalat('');
    try {
      const r = await fetch('/api/auth/masuk', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ nik, sandi, ingat, next }),
      });
      const j = (await r.json()) as { ok: boolean; error?: string; tujuan?: string };
      if (j.ok && j.tujuan) {
        // Muat penuh: menghapus cache rute milik sesi sebelumnya.
        window.location.assign(j.tujuan);
        return;
      }
      setGalat(j.error ?? 'Gagal masuk. Coba lagi.');
    } catch {
      setGalat('Jaringan terputus. Periksa sambungan, lalu coba lagi.');
    }
    setProses(false);
  }

  return (
    <>
      <form onSubmit={kirim} className="space-y-4" noValidate>
        {alasan === 'diam' && !galat && (
          <Catatan icon={Info}>Anda keluar otomatis karena tidak beraktivitas selama 30 menit.</Catatan>
        )}
        {alasan === 'sesi' && !galat && (
          <Catatan icon={Info} nada="progress">
            Sesi tidak valid, silakan masuk lagi.
          </Catatan>
        )}
        {galat && (
          <div role="alert" className="flex items-start gap-2 rounded-kontrol bg-status-overdue-soft px-3 py-2.5 text-meta font-medium text-status-overdue-strong">
            <CircleAlert className="mt-0.5 size-[18px] shrink-0" aria-hidden />
            {galat}
          </div>
        )}
        <Field id="nik" label="NIK">
          <input
            id="nik"
            className="kontrol uppercase"
            autoComplete="username"
            autoCapitalize="characters"
            spellCheck={false}
            value={nik}
            onChange={(e) => setNik(e.target.value)}
          />
        </Field>
        <Field id="sandi" label="Kata sandi">
          <div className="relative">
            <input
              id="sandi"
              className="kontrol pr-12"
              type={lihat ? 'text' : 'password'}
              autoComplete="current-password"
              value={sandi}
              onChange={(e) => setSandi(e.target.value)}
            />
            <IconButton
              icon={lihat ? EyeOff : Eye}
              label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              className="absolute right-0.5 top-1/2 -translate-y-1/2"
              onClick={() => setLihat((v) => !v)}
            />
          </div>
        </Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-body">
          <input type="checkbox" className="size-5 accent-[var(--primary-solid)]" checked={ingat} onChange={(e) => setIngat(e.target.checked)} />
          Ingat saya di perangkat ini
        </label>
        <Button type="submit" size="lg" icon={LogIn} full loading={proses} loadingText="Memeriksa…">
          Masuk
        </Button>
        <button
          type="button"
          aria-expanded={lupa}
          onClick={() => setLupa((v) => !v)}
          className="mx-auto flex min-h-11 items-center rounded-kontrol px-2 text-meta font-semibold text-primary underline underline-offset-2"
        >
          Lupa kata sandi?
        </button>
        {lupa && <Catatan icon={Info}>Hubungi Admin sistem departemen Anda untuk mengatur ulang kata sandi.</Catatan>}
      </form>

      {akun.length > 0 && (
        <details className="group mt-4 border-t border-border pt-2">
          <summary className="flex min-h-11 cursor-pointer items-center justify-between text-formlabel font-semibold">
            Akun demo (kata sandi: {sandiDemo})
            <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <ul className="mt-1 divide-y divide-border">
            {akun.map((a) => (
              <li key={a.nik}>
                <button
                  type="button"
                  onClick={() => {
                    setNik(a.nik);
                    setSandi(sandiDemo);
                    setGalat('');
                  }}
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-kontrol px-2 py-2 text-left hover:bg-accent"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-meta font-semibold">{a.nama}</span>
                    <span className="block truncate text-meta text-muted-foreground">
                      {a.role} · {a.dept}
                    </span>
                  </span>
                  <span className="shrink-0 font-mono text-meta text-primary">{a.nik}</span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
