'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { SkeletonHalaman } from '../ui/Layout';

/**
 * Skeleton saat pindah halaman. Tidak memakai loading.tsx: pada Next 15.5 batas
 * Suspense itu membuat navigasi query di halaman yang sama (filter, paginasi)
 * sesekali menggantung.
 */
export function IsiHalaman({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [tujuan, setTujuan] = useState<string | null>(null);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    clearTimeout(timer.current);
    setTujuan(null);
  }, [path]);

  useEffect(() => {
    const klik = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as Element).closest?.('a')) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target || a.hasAttribute('download') || a.origin !== window.location.origin) return;
      if (a.pathname === window.location.pathname || a.pathname.startsWith('/api/')) return;
      const ke = a.pathname;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (window.location.pathname !== ke) setTujuan(ke);
      }, 250);
    };
    document.addEventListener('click', klik);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('click', klik);
    };
  }, []);

  useEffect(() => {
    if (!tujuan) return;
    const t = setTimeout(() => setTujuan(null), 10_000);
    return () => clearTimeout(t);
  }, [tujuan]);

  return (
    <>
      {tujuan && tujuan !== path && <SkeletonHalaman />}
      <div className={tujuan && tujuan !== path ? 'hidden' : undefined}>{children}</div>
    </>
  );
}
