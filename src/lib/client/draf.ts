'use client';

import { useEffect, useRef, useState } from 'react';

interface Draf<T> {
  waktu: string;
  isi: T;
}

/**
 * DPR-FORM-04: simpan otomatis tiap 5 detik di perangkat. Draf tidak pernah
 * dikirim ke server sehingga tidak mungkin masuk daftar atau statistik.
 */
export function useDraf<T>(kunci: string | undefined, isi: T, aktif: boolean) {
  const [tawaran, setTawaran] = useState<Draf<T> | null>(null);
  const [siap, setSiap] = useState(false);
  const [tersimpan, setTersimpan] = useState<string | null>(null);
  const terakhir = useRef('');
  const isiRef = useRef(isi);
  useEffect(() => {
    isiRef.current = isi;
  });

  useEffect(() => {
    if (!kunci) return;
    try {
      const s = localStorage.getItem(kunci);
      if (s) setTawaran(JSON.parse(s) as Draf<T>);
    } catch {
      localStorage.removeItem(kunci);
    }
    terakhir.current = JSON.stringify(isiRef.current);
    setSiap(true);
  }, [kunci]);

  useEffect(() => {
    // Draf lama tidak ditimpa sebelum pengguna memilih Lanjutkan / Mulai baru.
    if (!kunci || !siap || tawaran || !aktif) return;
    const t = setInterval(() => {
      const s = JSON.stringify(isiRef.current);
      if (s === terakhir.current) return;
      terakhir.current = s;
      const waktu = new Date().toISOString();
      localStorage.setItem(kunci, JSON.stringify({ waktu, isi: isiRef.current }));
      setTersimpan(waktu);
    }, 5000);
    return () => clearInterval(t);
  }, [kunci, siap, tawaran, aktif]);

  return {
    tawaran,
    tersimpan,
    tutupTawaran: () => setTawaran(null),
    hapus: () => {
      if (kunci) localStorage.removeItem(kunci);
      setTawaran(null);
      setTersimpan(null);
    },
  };
}
