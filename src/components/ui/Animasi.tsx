'use client';

import { motion, useInView, useReducedMotion, type Variants } from 'motion/react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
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
 * - **Render pertama di klien selalu sama dengan HTML dari server.** Nilai
 *   `prefers-reduced-motion` tidak ada saat render di server, jadi tidak boleh
 *   dipakai untuk memilih markup render pertama. Lihat `useGerakAman`.
 */

const JARAK = 16;
const DURASI = 0.38;

/**
 * `useLayoutEffect` di klien, `useEffect` di server — isinya memang tidak
 * pernah perlu jalan di server, pemetaan ini hanya menghindari peringatan
 * "useLayoutEffect does nothing on the server".
 */
const useEfekSebelumLukis = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * `true` bila pengguna meminta gerak dikurangi — tapi baru **sesudah** komponen
 * terpasang.
 *
 * Penundaannya bukan gaya-gayaan. Media query ini tidak bisa dibaca saat render
 * di server, jadi bila render pertama di klien sudah memakai nilainya, markup
 * klien berbeda dari HTML server untuk setiap pengguna yang menyalakan
 * "kurangi gerak". React 19 lalu membuang seluruh HTML server dan merender
 * ulang dari nol — dan render ulang itu ikut menimpa `class` di `<html>`,
 * sehingga kelas `dark` yang dipasang skrip di `<head>` hilang: tema gelap
 * selalu kembali terang setiap halaman dimuat, dengan galat hidrasi React #418
 * di konsol. Dijaga oleh `tests/e2e/hidrasi.spec.ts` dan `kerangka.spec.ts`.
 *
 * Akibatnya satu frame pertama masih memakai keadaan awal animasi; sesudah itu
 * komponen di bawah ini langsung melompat ke keadaan akhir tanpa gerak.
 */
export function useGerakAman() {
  const kurangi = useReducedMotion() ?? false;
  const [terpasang, setTerpasang] = useState(false);
  useEffect(() => {
    setTerpasang(true);
  }, []);
  return terpasang && kurangi;
}

/**
 * Grafik (fase animasi, tirai, batang) tinggal di `ChartShell.tsx`. Diekspor
 * ulang di sini supaya impor lama tetap berlaku.
 */
export { BatangTumbuh, DURASI_GRAFIK } from './ChartShell';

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
 *
 * Yang dirender pertama adalah **angka akhirnya**, sama seperti HTML server:
 * teks yang berbeda di render pertama adalah galat hidrasi React #418, dan di
 * halaman dengan sembilan kartu KPI itu berarti sembilan ketidakcocokan. Nolnya
 * dipasang di efek sebelum frame pertama dilukis, jadi hitung-naiknya tetap
 * terlihat penuh untuk pengguna yang gerakannya tidak dikurangi, sementara
 * pengguna "kurangi gerak" tidak pernah melihat angka 0 berkelip.
 */
export function AngkaNaik({ nilai, durasi = 900 }: { nilai: number; durasi?: number }) {
  // Sengaja bukan `useGerakAman()`: nilainya hanya dipakai di dalam efek, tidak
  // untuk memilih apa yang dirender, jadi tidak perlu ditunda sampai terpasang.
  const diam = useReducedMotion() ?? false;
  const ref = useRef<HTMLSpanElement>(null);
  const terlihat = useInView(ref, { once: true, amount: 0.4 });
  const [tampil, setTampil] = useState(nilai);

  useEfekSebelumLukis(() => {
    // Sekali saja, saat terpasang: sesudah itu hitungannya diurus efek di bawah.
    if (!diam) setTampil(0);
  }, []);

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
