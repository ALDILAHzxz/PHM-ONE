'use client';

import { useEffect } from 'react';

const KEMBALI = 'phm:kembali';
const POSISI = 'phm:posisi:';

/** Kunci URL yang tidak terpengaruh urutan parameter. */
function kunci(url: string): string {
  const u = new URL(url, window.location.origin);
  u.searchParams.sort();
  return u.pathname + u.search;
}

export function tandaiKembali(tujuan: string): void {
  sessionStorage.setItem(KEMBALI, kunci(tujuan));
}

/** Simpan & pulihkan posisi gulir daftar saat kembali dari detail (NAV-01 AC-3). */
export function SimpanPosisi() {
  useEffect(() => {
    const simpan = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a[data-detail]');
      if (a) sessionStorage.setItem(POSISI + kunci(window.location.href), String(window.scrollY));
    };
    document.addEventListener('click', simpan, true);

    const k = kunci(window.location.href);
    if (sessionStorage.getItem(KEMBALI) === k) {
      sessionStorage.removeItem(KEMBALI);
      const y = Number(sessionStorage.getItem(POSISI + k) ?? 0);
      // Dua frame: tunggu tata letak selesai sebelum menggulir.
      requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, y)));
    }
    return () => document.removeEventListener('click', simpan, true);
  }, []);
  return null;
}
