'use client';

import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';
import type { ItemMenu } from './menu';

/**
 * Item menu yang punya sub-menu (mis. Admin). Mengklik induknya membuka/menutup
 * daftar sub-menu, BUKAN langsung pindah ke sub-menu pertama — pengguna yang
 * memilih tujuannya. Saat halaman yang terbuka ada di dalam grup, grup otomatis
 * terbuka supaya posisinya terlihat.
 *
 * Tiga tampilan: sidebar desktop (gelap), sidebar desktop yang diciutkan
 * (panel melayang di samping ikon), dan laci Menu di HP (terang).
 */
export function GrupMenu({ item, aktif, path, ciut = false, terang = false, kelas, onPilih }: {
  item: ItemMenu & { anak: NonNullable<ItemMenu['anak']> };
  aktif: boolean;
  path: string;
  ciut?: boolean;
  terang?: boolean;
  /** Kelas tombol induk, sama dengan item menu biasa di tampilan itu. */
  kelas: (on: boolean) => string;
  onPilih?: () => void;
}) {
  const [buka, setBuka] = useState(aktif);
  const idDaftar = useId();
  const tombol = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [posisi, setPosisi] = useState<{ top: number; left: number } | null>(null);

  // Pindah ke halaman di dalam grup (mis. lewat tautan lain) → grup terbuka.
  useEffect(() => {
    if (aktif && !ciut) setBuka(true);
  }, [aktif, ciut]);

  // Panel melayang (sidebar ciut): tutup saat klik di luar, Escape, atau pindah halaman.
  const melayang = ciut && buka;
  useEffect(() => {
    if (!melayang) return;
    const luar = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !tombol.current?.contains(t)) setBuka(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBuka(false);
        tombol.current?.focus();
      }
    };
    document.addEventListener('pointerdown', luar);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('pointerdown', luar);
      document.removeEventListener('keydown', esc);
    };
  }, [melayang]);
  useEffect(() => {
    if (ciut) setBuka(false);
  }, [ciut, path]);

  function alih() {
    if (ciut && !buka && tombol.current) {
      const r = tombol.current.getBoundingClientRect();
      setPosisi({ top: r.top, left: r.right + 8 });
    }
    setBuka((b) => !b);
  }

  const sub = (a: NonNullable<ItemMenu['anak']>[number], gaya: 'gelap' | 'terang' | 'melayang') => {
    const on = path === a.href || path.startsWith(`${a.href}/`);
    return (
      <li key={a.href}>
        <Link
          href={a.href}
          aria-current={on ? 'page' : undefined}
          onClick={() => {
            if (ciut) setBuka(false);
            onPilih?.();
          }}
          className={cn(
            'flex items-center gap-3 rounded-kontrol px-3 transition-colors',
            gaya === 'gelap' && ['min-h-11 text-meta hover:bg-sidebar-accent focus-visible:outline-sidebar-foreground', on ? 'bg-sidebar-accent font-semibold text-sidebar-foreground' : 'text-sidebar-muted hover:text-sidebar-foreground'],
            gaya === 'terang' && ['min-h-12 text-body hover:bg-accent', on ? 'bg-accent font-semibold text-primary' : 'text-foreground'],
            gaya === 'melayang' && ['min-h-11 text-meta hover:bg-accent', on ? 'bg-accent font-semibold text-primary' : 'text-foreground'],
          )}
        >
          <a.icon className={cn('size-[18px] shrink-0', gaya === 'gelap' && !on && 'opacity-80')} aria-hidden />
          <span className="flex-1">{a.label}</span>
        </Link>
      </li>
    );
  };

  const isiInduk: ReactNode = (
    <>
      {aktif && !terang && <span className="absolute inset-y-1 left-0 w-1 rounded-r-pil bg-brand-coral" aria-hidden />}
      <item.icon className="size-5 shrink-0" aria-hidden />
      {!ciut && (
        <>
          <span className="flex-1">{item.label}</span>
          <ChevronDown
            className={cn('size-[18px] shrink-0 transition-transform duration-200 motion-reduce:transition-none', buka && 'rotate-180')}
            aria-hidden
          />
        </>
      )}
    </>
  );

  return (
    <>
      <button
        ref={tombol}
        type="button"
        aria-expanded={buka}
        aria-controls={idDaftar}
        aria-label={ciut ? item.label : undefined}
        title={ciut ? item.label : undefined}
        data-tour={item.key === 'admin' ? 'admin' : undefined}
        onClick={alih}
        // Saat grup terbuka, sorotan pindah ke sub-menu yang aktif; induknya
        // cukup ditandai garis koral + tebal.
        className={cn(kelas(aktif && (!buka || ciut)), aktif && 'font-semibold')}
      >
        {isiInduk}
      </button>

      {!ciut && (
        // Buka/tutup dengan animasi tinggi (grid 0fr → 1fr). `inert` menjaga
        // tautan yang tersembunyi tidak bisa difokus lewat Tab.
        <div
          className={cn(
            // `visibility` ikut ditransisikan: berubah ke hidden SETELAH animasi
            // tutup selesai, sehingga tautan benar-benar tersembunyi (bukan
            // hanya terpotong setinggi 0).
            'grid transition-[grid-template-rows,visibility] duration-200 ease-out motion-reduce:transition-none',
            buka ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]',
          )}
          inert={!buka}
        >
          <ul id={idDaftar} aria-label={`Menu ${item.label}`} className={cn('min-h-0 space-y-1 overflow-hidden', terang ? 'pl-8 pt-1' : 'pl-5 pt-1')}>
            {item.anak.map((a) => sub(a, terang ? 'terang' : 'gelap'))}
          </ul>
        </div>
      )}

      {melayang &&
        posisi &&
        createPortal(
          <div
            ref={panel}
            style={{ top: posisi.top, left: posisi.left }}
            className="fixed z-drawer w-56 rounded-kartu border border-border bg-card p-1.5 text-foreground shadow-pop"
          >
            <p className="px-3 pb-1 pt-1.5 text-badge font-semibold uppercase tracking-wide text-muted-foreground">{item.label}</p>
            <ul id={idDaftar} aria-label={`Menu ${item.label}`} className="space-y-0.5">
              {item.anak.map((a) => sub(a, 'melayang'))}
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
