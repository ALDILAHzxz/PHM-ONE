'use client';

import { useEffect, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

/**
 * Bar aksi yang menempel di bawah layar HP (FRM-04, FRM-05).
 *
 * Dua masalah dari audit 6 Des 2026 diselesaikan di satu tempat supaya form
 * dan halaman detail tidak pernah berbeda perilaku:
 *
 * 1. Bar ini dulu menutupi daftar pilihan mesin. `Combobox` memasang penanda
 *    `data-kombo-buka` di `<html>` selagi daftarnya terbuka, dan aturan di
 *    `globals.css` menggeser bar ke bawah layar selama itu.
 * 2. Tombol apung Bheesa menutupi ujung tombol Simpan. Selagi bar terpasang,
 *    penanda `data-bar-aksi-aktif` menyalakan `--h-baraksi`, yang dipakai
 *    tombol apung untuk menaikkan dirinya.
 *
 * Penandanya dihitung (bukan boolean) agar dua bar yang sempat hidup
 * bersamaan saat berpindah halaman tidak saling mematikan.
 */
export function BarAksiBawah({ children, testId }: { children: ReactNode; testId?: string }) {
  useEffect(() => {
    const el = document.documentElement;
    const n = Number(el.dataset.barAksiAktif ?? '0') + 1;
    el.dataset.barAksiAktif = String(n);
    return () => {
      const sisa = Number(el.dataset.barAksiAktif ?? '1') - 1;
      if (sisa > 0) el.dataset.barAksiAktif = String(sisa);
      else delete el.dataset.barAksiAktif;
    };
  }, []);

  return (
    <>
      <div
        data-bar-aksi
        data-testid={testId}
        className={cn(
          'tanpa-cetak fixed inset-x-0 z-nav border-t border-border bg-card px-4 py-2.5 shadow-pop desktop:hidden',
          'bottom-[calc(var(--h-bottomnav)+env(safe-area-inset-bottom))]',
        )}
      >
        {children}
      </div>
      {/* Ruang cadangan agar isi halaman terakhir tidak tertutup bar. */}
      <div className="h-16 desktop:hidden" aria-hidden />
    </>
  );
}
