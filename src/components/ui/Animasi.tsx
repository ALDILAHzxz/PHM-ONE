'use client';

import { motion, useInView, useReducedMotion, type Variants } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { fmtAngka } from '@/lib/format';

/**
 * Primitif animasi bersama (REV-G).
 *
 * Aturan yang dipegang semua komponen di berkas ini:
 * - `prefers-reduced-motion` dihormati: elemen langsung tampil pada keadaan
 *   akhir, tanpa gerak dan tanpa hitung-naik.
 * - Tidak ada pergeseran tata letak (CLS): yang dianimasikan hanya `opacity`
 *   dan `transform`, tidak pernah tinggi/lebar/margin.
 * - Animasi masuk berjalan sekali per elemen (`once: true`).
 */

const JARAK = 16;
const DURASI = 0.38;

export function useGerakAman() {
  return useReducedMotion() ?? false;
}

/**
 * Satu pintu bagi semua grafik: pasang `ref` pada bungkusnya, lalu pakai
 * `jalan` untuk memilih keadaan akhir.
 *
 * `jalan` sudah bernilai `true` sejak render pertama bila pengguna meminta
 * gerak dikurangi — jadi pemanggil cukup menulis satu keadaan akhir, tidak
 * perlu mencabangkan markup. Yang dicabangkan hanya `transition`-nya.
 *
 * Berjalan sekali per elemen (`once: true`), seperti primitif lain di berkas ini.
 */
export function useTampil<T extends Element>(amount = 0.25) {
  const ref = useRef<T>(null);
  const terlihat = useInView(ref, { once: true, amount });
  const diam = useGerakAman();
  return { ref, jalan: diam || terlihat, diam };
}

/** Lama animasi gambar grafik, dalam milidetik. */
export const DURASI_GRAFIK = 850;

/** Satu blok yang memudar naik saat pertama kali terlihat. */
export function Muncul({
  children,
  delay = 0,
  className,
  as = 'div',
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: 'div' | 'section' | 'li';
}) {
  const diam = useGerakAman();
  const Tag = motion[as];

  if (diam) {
    const Plain = as;
    return <Plain className={className}>{children}</Plain>;
  }

  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y: JARAK }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15, margin: '0px 0px -40px 0px' }}
      transition={{ duration: DURASI, delay, ease: [0.22, 0.61, 0.36, 1] }}
    >
      {children}
    </Tag>
  );
}

/**
 * Pembungkus daftar: anak-anaknya muncul berurutan dengan jeda kecil.
 * Pakai bersama <Anak> untuk tiap item.
 */
export function Berurut({
  children,
  className,
  jeda = 0.05,
}: {
  children: ReactNode;
  className?: string;
  jeda?: number;
}) {
  const diam = useGerakAman();
  if (diam) return <div className={className}>{children}</div>;

  const induk: Variants = {
    diam: {},
    tampil: { transition: { staggerChildren: jeda } },
  };

  return (
    <motion.div
      className={className}
      variants={induk}
      initial="diam"
      whileInView="tampil"
      viewport={{ once: true, amount: 0.1, margin: '0px 0px -40px 0px' }}
    >
      {children}
    </motion.div>
  );
}

const anakVar: Variants = {
  diam: { opacity: 0, y: JARAK },
  tampil: { opacity: 1, y: 0, transition: { duration: DURASI, ease: [0.22, 0.61, 0.36, 1] } },
};

export function Anak({ children, className }: { children: ReactNode; className?: string }) {
  const diam = useGerakAman();
  if (diam) return <div className={className}>{children}</div>;
  return (
    <motion.div className={className} variants={anakVar}>
      {children}
    </motion.div>
  );
}

/**
 * Angka yang naik dari 0 ke nilai akhir saat pertama kali terlihat.
 *
 * Lebar sel tidak berubah selama hitungan karena angka dirender dengan
 * `angka-rata` (tabular-nums) di pemanggilnya.
 */
export function AngkaNaik({ nilai, durasi = 900 }: { nilai: number; durasi?: number }) {
  const diam = useGerakAman();
  const ref = useRef<HTMLSpanElement>(null);
  const terlihat = useInView(ref, { once: true, amount: 0.4 });
  const [tampil, setTampil] = useState(diam ? nilai : 0);

  useEffect(() => {
    if (diam || !terlihat) {
      if (diam) setTampil(nilai);
      return;
    }
    if (nilai === 0) {
      setTampil(0);
      return;
    }

    let raf = 0;
    const mulai = performance.now();
    const langkah = (t: number) => {
      const p = Math.min(1, (t - mulai) / durasi);
      // ease-out cubic: cepat di awal, melambat di akhir.
      const e = 1 - Math.pow(1 - p, 3);
      setTampil(Math.round(nilai * e));
      if (p < 1) raf = requestAnimationFrame(langkah);
    };
    raf = requestAnimationFrame(langkah);
    return () => cancelAnimationFrame(raf);
  }, [diam, terlihat, nilai, durasi]);

  return <span ref={ref}>{fmtAngka(tampil)}</span>;
}

/** Batang chart yang tumbuh dari 0 saat masuk viewport. */
export function BatangTumbuh({
  panjang,
  className,
  tegak = false,
  delay = 0,
}: {
  /** Panjang akhir dalam persen (0–100). */
  panjang: number;
  className?: string;
  /** true = tumbuh ke atas (bar chart vertikal), false = ke kanan. */
  tegak?: boolean;
  delay?: number;
}) {
  const diam = useGerakAman();
  const sisi = tegak ? 'height' : 'width';
  const akhir = `${Math.max(0, Math.min(100, panjang))}%`;

  if (diam) return <span className={className} style={{ [sisi]: akhir }} aria-hidden />;

  return (
    <motion.span
      className={className}
      aria-hidden
      initial={{ [sisi]: '0%' }}
      whileInView={{ [sisi]: akhir }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.7, delay, ease: [0.22, 0.61, 0.36, 1] }}
    />
  );
}
