'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Check, KeyRound, LogOut, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { cn } from '@/lib/cn';
import { ROLE_LABEL } from '@/lib/constants';
import { inisial } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { kelasTombol } from '../ui/Button';

type Teks = 'normal' | 'besar';

/**
 * Drawer profil di sisi kanan (REV-A8).
 *
 * Menggantikan blok profil di kiri bawah sidebar dan menu "Tampilan & sandi".
 * Isinya: identitas, ukuran teks, ganti kata sandi, dan Keluar di bagian bawah.
 * Tema TIDAK ada di sini — sudah menjadi satu tombol ikon di header (REV-A6).
 *
 * Ditutup dengan klik overlay, tombol X, atau Esc.
 */
export function DrawerProfil({
  open,
  onClose,
  onKeluar,
  user,
  departemen,
}: {
  open: boolean;
  onClose: () => void;
  onKeluar: () => void;
  user: SessionUser;
  departemen: string;
}) {
  const path = usePathname();
  const [teks, setTeks] = useState<Teks>('normal');

  useEffect(() => {
    try {
      setTeks(localStorage.getItem('phm-teks') === 'besar' ? 'besar' : 'normal');
    } catch {
      /* abaikan */
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open, onClose]);

  function ubahTeks(v: Teks) {
    setTeks(v);
    document.documentElement.dataset.teks = v;
    try {
      localStorage.setItem('phm-teks', v);
    } catch {
      /* tetap berlaku untuk halaman ini */
    }
  }

  return (
    <div
      className={cn('tanpa-cetak fixed inset-0 z-drawer', !open && 'pointer-events-none')}
      aria-hidden={!open}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onClick={onClose}
        className={cn(
          'absolute inset-0 bg-overlay transition-opacity duration-200 motion-reduce:transition-none',
          open ? 'opacity-100' : 'opacity-0',
        )}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Profil dan pengaturan"
        className={cn(
          'absolute inset-y-0 right-0 flex w-[min(22rem,92vw)] flex-col bg-card shadow-modal',
          'transition-transform duration-300 ease-out motion-reduce:transition-none',
          open ? 'translate-x-0' : 'translate-x-full',
        )}
      >
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-h3 font-bold">Profil</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup profil"
            className="inline-flex size-11 items-center justify-center rounded-kontrol text-muted-foreground hover:bg-muted"
          >
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="inline-flex size-14 shrink-0 items-center justify-center rounded-pil bg-accent text-h3 font-bold text-primary"
            >
              {inisial(user.name)}
            </span>
            <div className="min-w-0 leading-snug">
              <p className="truncate text-h3 font-bold">{user.name}</p>
              <p className="truncate text-meta text-muted-foreground">{user.nik}</p>
            </div>
          </div>

          <dl data-testid="kartu-user" className="rounded-kontrol bg-muted px-3 py-2">
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-meta text-muted-foreground">Role</dt>
              <dd className="text-meta font-semibold">{ROLE_LABEL[user.role]}</dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-1.5">
              <dt className="text-meta text-muted-foreground">Departemen</dt>
              <dd className="text-right text-meta font-semibold">{departemen}</dd>
            </div>
          </dl>

          <fieldset>
            <legend className="mb-1.5 text-formlabel font-semibold">Ukuran teks</legend>
            <div className="flex gap-2">
              {(
                [
                  ['normal', 'Normal'],
                  ['besar', 'Besar'],
                ] as [Teks, string][]
              ).map(([v, l]) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={teks === v}
                  onClick={() => ubahTeks(v)}
                  className={cn(
                    'inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-kontrol border px-2 text-meta font-semibold',
                    teks === v ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
                  )}
                >
                  {teks === v && <Check className="size-4 shrink-0" aria-hidden />}
                  {l}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <p className="mb-1.5 text-formlabel font-semibold">Keamanan</p>
            <Link
              href={`/ganti-sandi?next=${encodeURIComponent(path)}`}
              onClick={onClose}
              className={kelasTombol('secondary', 'md', true)}
            >
              <KeyRound className="size-[18px]" aria-hidden />
              Ganti kata sandi
            </Link>
          </div>
        </div>

        <div className="border-t border-border p-4 aman-bawah">
          <button
            type="button"
            onClick={() => {
              onClose();
              onKeluar();
            }}
            className={cn(kelasTombol('secondary', 'md', true), 'text-status-rejected-strong')}
          >
            <LogOut className="size-[18px]" aria-hidden />
            Keluar
          </button>
        </div>
      </aside>
    </div>
  );
}
