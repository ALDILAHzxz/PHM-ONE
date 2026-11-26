'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

/** Query yang sudah diminta tetapi belum tampil; dibagi semua pemakai hook. */
let tertunda: { pathname: string; query: string } | null = null;

/**
 * Baca/tulis state daftar di query URL (NAV-01). Mengubah filter kembali ke
 * halaman 1.
 *
 * Penanda muat dihitung sendiri (tanpa useTransition) dan ditulis ke <html
 * data-memuat> agar daftar bisa diredupkan lewat CSS.
 */
export function useQuery() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const url = params.size ? `${pathname}?${params}` : pathname;
  const [tujuan, setTujuan] = useState<string | null>(null);
  const memuat = tujuan !== null && tujuan !== url;

  useEffect(() => {
    tertunda = null;
    setTujuan(null);
  }, [url]);
  useEffect(() => {
    if (!tujuan) return;
    // Navigasi gagal (mis. jaringan putus): jangan biarkan kontrol terkunci.
    const t = setTimeout(() => {
      tertunda = null;
      setTujuan(null);
    }, 8000);
    return () => clearTimeout(t);
  }, [tujuan]);

  useEffect(() => {
    if (!memuat) return;
    // Baru diredupkan bila lebih dari 150 ms, supaya tidak berkedip.
    const t = setTimeout(() => (document.documentElement.dataset.memuat = '1'), 150);
    return () => {
      clearTimeout(t);
      delete document.documentElement.dataset.memuat;
    };
  }, [memuat]);

  const ubah = useCallback(
    (perubahan: Record<string, string | null>, opsi: { tetapHalaman?: boolean; push?: boolean; scroll?: boolean } = {}) => {
      // Dua perubahan cepat tidak boleh saling menimpa: mulai dari yang tertunda.
      const p = new URLSearchParams(tertunda?.pathname === pathname ? tertunda.query : params.toString());
      for (const [k, v] of Object.entries(perubahan)) {
        if (v) p.set(k, v);
        else p.delete(k);
      }
      if (!opsi.tetapHalaman) p.delete('page');
      const s = p.toString();
      const baru = s ? `${pathname}?${s}` : pathname;
      if (baru === url && !tertunda) return;
      tertunda = { pathname, query: s };
      setTujuan(baru);
      (opsi.push ? router.push : router.replace)(baru, { scroll: opsi.scroll ?? false });
    },
    [params, pathname, router, url],
  );

  return { params, pathname, ubah, memuat, url };
}
