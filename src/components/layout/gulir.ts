'use client';

import { useEffect, useState } from 'react';

/**
 * `true` begitu halaman digulir lebih dari `ambang` piksel (REV-H1).
 *
 * Dipakai header untuk berganti dari solid ke kaca. Pembacaan dilakukan di
 * dalam `requestAnimationFrame` supaya satu rangkaian gulir tidak memicu
 * puluhan render, dan state hanya diperbarui saat nilainya benar-benar
 * berubah — bukan setiap peristiwa scroll.
 */
export function useTergulir(ambang = 8): boolean {
  const [tergulir, setTergulir] = useState(false);

  useEffect(() => {
    let menunggu = false;
    const baca = () => {
      menunggu = false;
      setTergulir(window.scrollY > ambang);
    };
    const onScroll = () => {
      if (menunggu) return;
      menunggu = true;
      requestAnimationFrame(baca);
    };
    // Posisi awal diperiksa sekali: halaman bisa dimuat dalam keadaan tergulir
    // (kembali dari halaman lain, atau tautan #anchor).
    baca();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ambang]);

  return tergulir;
}
