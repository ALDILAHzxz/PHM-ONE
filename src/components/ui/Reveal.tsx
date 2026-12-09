'use client';

import { useEffect, useRef, type ElementType, type ReactNode } from 'react';

/**
 * Animasi masuk saat elemen pertama kali terlihat (REV-G1).
 *
 * Memakai IntersectionObserver langsung, bukan `whileInView` dari motion,
 * karena komponen ini dipakai oleh `Card` yang dirender di hampir setiap
 * halaman: satu observer bersama jauh lebih murah daripada ratusan instance
 * motion, dan tidak menambah JavaScript ke bundel tiap halaman.
 *
 * Keadaan awal ditulis sebagai style inline, bukan kelas, supaya elemen tidak
 * pernah terlihat "melompat" di antara render server dan hidrasi.
 *
 * `prefers-reduced-motion` dihormati: elemen langsung tampil pada keadaan
 * akhir dan observer tidak dipasang sama sekali.
 */

let observer: IntersectionObserver | null = null;

function ambilObserver() {
  if (observer) return observer;
  observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.opacity = '1';
        el.style.transform = 'none';
        observer?.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -40px 0px', threshold: 0.08 },
  );
  return observer;
}

export function Reveal({
  children,
  className,
  as: As = 'div',
  delay = 0,
  id,
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  /** Jeda dalam detik, untuk efek berurutan antar kartu. */
  delay?: number;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      el.style.opacity = '1';
      el.style.transform = 'none';
      return;
    }

    el.style.opacity = '0';
    el.style.transform = 'translateY(16px)';
    el.style.transition = `opacity 380ms ease-out ${delay}s, transform 380ms cubic-bezier(.22,.61,.36,1) ${delay}s`;

    const obs = ambilObserver();
    obs.observe(el);
    return () => obs.unobserve(el);
  }, [delay]);

  return (
    <As ref={ref} className={className} id={id}>
      {children}
    </As>
  );
}
