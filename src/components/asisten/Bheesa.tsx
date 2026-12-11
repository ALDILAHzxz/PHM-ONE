'use client';

/**
 * Tombol apung Bheesa dan panelnya.
 *
 * Dua perilaku yang berbeda menurut lebar layar, dan alasannya:
 *
 * - **Desktop (≥1024px):** drawer kanan **non-modal**. Halaman di belakangnya
 *   tetap bisa dibaca dan diklik, karena gunanya justru membandingkan jawaban
 *   dengan angka di layar.
 * - **Ponsel:** lembar penuh **modal** dengan jebakan fokus dan gulir badan
 *   dikunci — di layar sempit, drawer separuh membuat keduanya tidak terpakai.
 *
 * Posisi tombol dihitung dari tinggi bar bawah Proto (`--h-bottomnav`) plus
 * area aman, supaya ia tidak pernah menutupi menu bawah di ponsel.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Clock, Maximize2, X } from 'lucide-react';
import { AvatarBheesa } from './AvatarBheesa';
import { cn } from '@/lib/cn';
import { domainTersedia } from '@/lib/asisten/kebijakan';
import type { SessionUser } from '@/lib/types';
import { Badge } from '../ui/Badge';
import { Komposer } from './Komposer';
import { Percakapan } from './Percakapan';
import { Riwayat } from './Riwayat';
import { useBheesa } from './konteks';
import { bukaBheesaPenuh } from './ModePenuh';

const DESKTOP = '(min-width: 1024px)';

export function Bheesa({ user, demo }: { user: SessionUser; demo: boolean }) {
  const path = usePathname();
  const b = useBheesa();
  const fab = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [lebar, setLebar] = useState(true);
  const [riwayat, setRiwayat] = useState(false);
  const sembunyi = path === '/bheesa';

  useEffect(() => {
    const m = window.matchMedia(DESKTOP);
    const pada = () => setLebar(m.matches);
    pada();
    m.addEventListener('change', pada);
    return () => m.removeEventListener('change', pada);
  }, []);

  // Tombol apung dilepas dari DOM selagi panel terbuka, jadi fokus tidak bisa
  // dikembalikan di dalam `tutup()` — ref-nya masih menunjuk node yang sudah
  // dicabut. Penandanya dibaca di efek berikutnya, sesudah tombolnya terpasang
  // kembali.
  const perluFokus = useRef(false);

  const tutup = useCallback(() => {
    b.tutup();
    setRiwayat(false);
    perluFokus.current = true;
  }, [b]);

  useEffect(() => {
    if (b.buka || !perluFokus.current) return;
    perluFokus.current = false;
    fab.current?.focus();
  }, [b.buka]);

  // Ctrl/⌘+J membuka dan menutup. Tidak ada shortcut global lain di Proto yang
  // memakai J, jadi tidak ada yang tertimpa.
  useEffect(() => {
    const tekan = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        if (b.buka) tutup();
        else b.bukaPanel();
      }
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [b, tutup]);

  // Gulir badan dikunci hanya saat lembar penuh di ponsel.
  useEffect(() => {
    if (!b.buka || lebar) return;
    const asal = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = asal;
    };
  }, [b.buka, lebar]);

  useEffect(() => {
    if (b.buka) panel.current?.focus();
  }, [b.buka]);

  if (sembunyi) return null;

  return (
    <>
      {!b.buka && (
        <button
          type="button"
          ref={fab}
          onClick={b.bukaPanel}
          aria-expanded={false}
          aria-controls="bheesa-panel"
          aria-label="Buka Bheesa, asisten data"
          title="Tanya Bheesa (Ctrl + J)"
          data-tour="bheesa"
          className={cn(
            'tanpa-cetak fixed right-4 z-shell inline-flex size-14 items-center justify-center rounded-pil',
            'bg-primary-solid text-primary-foreground shadow-pop transition-colors hover:bg-primary-hover',
            'bottom-[calc(var(--h-bottomnav)+1rem+env(safe-area-inset-bottom))] desktop:bottom-6 desktop:right-6',
          )}
        >
          <AvatarBheesa className="size-8" />
        </button>
      )}

      {b.buka && (
        <>
          {!lebar && <div className="tanpa-cetak fixed inset-0 z-drawer bg-overlay" aria-hidden onClick={tutup} />}
          <div
            id="bheesa-panel"
            ref={panel}
            tabIndex={-1}
            role="dialog"
            aria-modal={!lebar}
            aria-label="Bheesa, asisten data"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation();
                tutup();
              }
              if (e.key === 'Tab' && !lebar) jebakFokus(e, panel.current);
            }}
            className={cn(
              'tanpa-cetak fixed z-drawer flex flex-col overflow-hidden bg-background outline-none',
              'inset-x-0 bottom-0 top-0 pb-[env(safe-area-inset-bottom)]',
              'desktop:inset-y-4 desktop:left-auto desktop:right-4 desktop:w-[26rem] desktop:rounded-kartu desktop:border desktop:border-border desktop:shadow-modal',
            )}
          >
            <Kepala demo={demo} onRiwayat={() => setRiwayat((x) => !x)} riwayatBuka={riwayat} onTutup={tutup} />

            <div className="relative min-h-0 flex-1">
              {riwayat && (
                <div className="absolute inset-0 z-10 border-r border-border bg-card p-3">
                  <Riwayat
                    riwayat={b.riwayat}
                    idAktif={b.idAktif}
                    onPilih={(id) => {
                      b.muatPercakapan(id);
                      setRiwayat(false);
                    }}
                    onBaru={() => {
                      b.baru();
                      setRiwayat(false);
                    }}
                    onHapus={b.hapusRiwayat}
                  />
                </div>
              )}
              <div className="h-full overflow-y-auto overscroll-contain px-3 py-3">
                <Percakapan
                  user={user}
                  utas={b.utas}
                  sibuk={b.sibuk}
                  galat={b.galat}
                  sesiHabis={b.sesiHabis}
                  luring={b.luring}
                  onChip={b.kirim}
                  onUlangi={b.ulangi}
                  ringkas
                />
              </div>
            </div>

            <div className="border-t border-border bg-card px-3 py-2">
              <Komposer
                onKirim={b.kirim}
                onBatal={b.batal}
                sibuk={b.sibuk}
                luring={b.luring}
                tersedia={domainTersedia(user)}
                autoFocus
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function Kepala({
  demo,
  onRiwayat,
  riwayatBuka,
  onTutup,
}: {
  demo: boolean;
  onRiwayat: () => void;
  riwayatBuka: boolean;
  onTutup: () => void;
}) {
  return (
    <div className="flex items-center gap-2.5 bg-sidebar px-3 py-2.5 text-sidebar-foreground">
      {/* BHS-03: wajah sendiri, dengan lingkaran latar supaya tidak menyatu dengan ikon kontrol di sebelahnya. */}
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-pil bg-sidebar-accent">
        <AvatarBheesa className="size-7" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-h3 font-bold">Bheesa</span>
        <span className="block text-badge text-sidebar-muted">Asisten data · hanya membaca</span>
      </span>
      {demo && <Badge nada="progress">DEMO</Badge>}
      <button
        type="button"
        onClick={onRiwayat}
        aria-expanded={riwayatBuka}
        aria-label="Riwayat percakapan"
        title="Riwayat percakapan"
        className="inline-flex size-11 items-center justify-center rounded-kontrol hover:bg-sidebar-accent"
      >
        <Clock className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => {
          onTutup();
          bukaBheesaPenuh();
        }}
        aria-label="Perbesar Bheesa ke layar penuh"
        title="Perbesar"
        className="inline-flex size-11 items-center justify-center rounded-kontrol hover:bg-sidebar-accent"
      >
        <Maximize2 className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        onClick={onTutup}
        aria-label="Tutup Bheesa"
        title="Tutup"
        className="inline-flex size-11 items-center justify-center rounded-kontrol hover:bg-sidebar-accent"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}

const BISA_FOKUS = 'button:not([disabled]), a[href], textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

function jebakFokus(e: React.KeyboardEvent, akar: HTMLElement | null) {
  const f = akar ? [...akar.querySelectorAll<HTMLElement>(BISA_FOKUS)] : [];
  if (f.length === 0) return;
  const awal = f[0];
  const akhir = f[f.length - 1];
  if (e.shiftKey && (document.activeElement === awal || document.activeElement === akar)) {
    e.preventDefault();
    akhir.focus();
  } else if (!e.shiftKey && document.activeElement === akhir) {
    e.preventDefault();
    awal.focus();
  }
}
