'use client';

import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { panggilAksi } from '@/lib/client/api';
import type { Role } from '@/lib/types';
import { Button } from './Button';
import { useToast } from './Toast';
import { langkahTur, type Langkah } from './langkah-tur';

export const PERISTIWA_TUR = 'phm:tur';
export const PERISTIWA_TUR_DRAWER = 'phm:tur-drawer';

interface Kotak {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Elemen versi yang sedang tampil (mobile/desktop memakai nama data-tour yang sama). */
function cari(nama: string | undefined): HTMLElement | null {
  if (!nama) return null;
  for (const n of nama.split(','))
    for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${n.trim()}"]`)) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden') return el;
    }
  return null;
}

/**
 * Penjaga satu kali per muat halaman. `mulaiOtomatis` berasal dari data server
 * dan baru ikut berubah sesudah halaman diambil ulang, jadi tanpa penjaga ini
 * tur bisa terbuka lagi saat layout dipasang ulang (pindah grup rute,
 * `router.refresh()`) walau servernya sudah mencatatnya.
 */
let sudahOtomatis = false;

/** Tur spotlight login pertama, isi per role (HELP-01, design.md §4.12). */
export function Tour({ role, mulaiOtomatis }: { role: Role; mulaiOtomatis: boolean }) {
  // Mulai dengan null saat SSR: tur baru boleh terbuka dari efek di klien, agar
  // tidak ada hydration mismatch maupun kedipan di render pertama.
  const [i, setI] = useState<number | null>(null);
  const [kotak, setKotak] = useState<Kotak | null>(null);
  const kartu = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const langkah = langkahTur(role);
  const l: Langkah | null = i === null ? null : langkah[i];

  // Satu-satunya tempat tur dibuka tanpa diminta. Tandanya dicatat di server
  // saat itu juga: dulu tanda itu hanya ditulis bila pengguna menekan
  // Lewati/Selesai, sehingga tur yang diabaikan kembali di setiap login.
  // Catatan di localStorage dihapus — dua tempat simpan bisa berbeda isi
  // (mis. data server di-seed ulang) dan itu membuat turnya kadang justru
  // tidak muncul di login pertama.
  useEffect(() => {
    if (!mulaiOtomatis || sudahOtomatis) return;
    sudahOtomatis = true;
    setI(0);
    void panggilAksi('tur.ditampilkan');
  }, [mulaiOtomatis]);

  useEffect(() => {
    const buka = () => setI(0);
    window.addEventListener(PERISTIWA_TUR, buka);
    return () => window.removeEventListener(PERISTIWA_TUR, buka);
  }, []);

  useEffect(() => {
    if (l?.path && l.path !== path) router.push(l.path);
  }, [l, path, router]);

  const ukur = useCallback(() => {
    const el = cari(l?.target);
    if (!el) return setKotak(null);
    const r = el.getBoundingClientRect();
    setKotak({ top: r.top, left: r.left, width: r.width, height: Math.min(r.height, window.innerHeight * 0.55) });
  }, [l]);

  // Gulir ke sasaran sekali per langkah, lalu ikuti posisinya.
  useEffect(() => {
    if (!l) {
      window.dispatchEvent(new CustomEvent(PERISTIWA_TUR_DRAWER, { detail: { open: false } }));
      return;
    }
    setKotak(null);
    if (l.path && l.path !== path) return;
    const butuhDrawer = l.target?.split(',').some((t) => t.trim().startsWith('drawer-')) ?? false;
    window.dispatchEvent(new CustomEvent(PERISTIWA_TUR_DRAWER, { detail: { open: butuhDrawer } }));

    let coba = 0;
    const t = setInterval(() => {
      const el = cari(l.target);
      if (el || ++coba > 25) {
        clearInterval(t);
        const r = el?.getBoundingClientRect();
        if (el && r && (r.top < 60 || r.bottom > window.innerHeight - 90) && getComputedStyle(el).position !== 'fixed' && !el.closest('aside,nav,header'))
          el.scrollIntoView({ block: r.height > window.innerHeight * 0.5 ? 'start' : 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        ukur();
      }
    }, 80);
    const ikut = setInterval(ukur, 250);
    window.addEventListener('resize', ukur);
    window.addEventListener('scroll', ukur, true);
    return () => {
      clearInterval(t);
      clearInterval(ikut);
      window.removeEventListener('resize', ukur);
      window.removeEventListener('scroll', ukur, true);
    };
  }, [l, ukur, path]);

  useLayoutEffect(() => {
    if (l) kartu.current?.focus({ preventScroll: true });
  }, [l]);

  const akhiri = useCallback(async () => {
    setI(null);
    setKotak(null);
    window.dispatchEvent(new CustomEvent(PERISTIWA_TUR_DRAWER, { detail: { open: false } }));
    const h = await panggilAksi('tur.selesai');
    toast(h.ok ? 'Siap! Anda bisa mengulang tur di Menu › Bantuan.' : h.error, h.ok ? 'sukses' : 'galat');
    router.refresh();
  }, [router, toast]);

  if (l === null || i === null) return null;
  const akhir = i === langkah.length - 1;

  return (
    <div className="tanpa-cetak fixed inset-0 z-tur" data-testid="tur">
      {/* Penutup latar: menahan klik ke halaman selama tur. */}
      <div className="absolute inset-0" style={kotak ? undefined : { background: 'var(--overlay)' }} />
      {kotak && (
        <div
          aria-hidden
          className="absolute rounded-kartu ring-4 ring-primary transition-all duration-200"
          style={{
            top: kotak.top - 6, left: kotak.left - 6, width: kotak.width + 12, height: kotak.height + 12, boxShadow: '0 0 0 4px var(--primary), 0 0 0 200vmax var(--overlay)',
          }}
        />
      )}
      <div
        ref={kartu}
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-tur"
        aria-describedby="isi-tur"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') void akhiri();
          if (e.key === 'Tab') jebakFokus(e, kartu.current);
        }}
        style={posisi(kotak, (kartu.current?.offsetHeight ?? 260) + 8)}
        className="absolute w-80 max-w-[calc(100vw-2rem)] rounded-kartu border border-border bg-card p-4 shadow-modal outline-none"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id="judul-tur" className="text-h3 font-semibold">
            {l.judul}
          </h2>
          <span className="angka-rata shrink-0 text-meta text-muted-foreground">
            {i + 1} / {langkah.length}
          </span>
        </div>
        <p id="isi-tur" className="mt-1.5 text-body">
          {l.isi}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Button variant="ghost" size="sm" icon={X} onClick={() => void akhiri()}>
            Lewati
          </Button>
          <div className="flex gap-2">
            {i > 0 && (
              <Button variant="secondary" size="sm" icon={ArrowLeft} onClick={() => setI(i - 1)}>
                Kembali
              </Button>
            )}
            {akhir ? (
              <Button size="sm" icon={Check} onClick={() => void akhiri()}>
                Selesai, mulai pakai
              </Button>
            ) : (
              <Button size="sm" icon={ArrowRight} onClick={() => setI(i + 1)}>
                Lanjut
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function jebakFokus(e: React.KeyboardEvent, akar: HTMLElement | null) {
  const f = akar ? [...akar.querySelectorAll<HTMLElement>('button:not([disabled])')] : [];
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

function posisi(k: Kotak | null, tinggi: number): React.CSSProperties {
  if (!k || typeof window === 'undefined') return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
  const W = window.innerWidth;
  const H = window.innerHeight;
  const lebar = Math.min(320, W - 32);
  const jepit = (v: number, a: number, b: number) => Math.max(a, Math.min(v, b));
  const left = jepit(k.left + k.width / 2 - lebar / 2, 16, W - lebar - 16);
  // Kanan (mis. sidebar), bawah, lalu atas; selain itu tengah bawah layar.
  if (W >= 1024 && k.left + k.width + 24 + lebar < W && k.width < W * 0.4) return { left: k.left + k.width + 24, top: jepit(k.top, 16, H - tinggi - 16) };
  if (k.top + k.height > 0 && k.top + k.height + 36 + tinggi < H) return { left, top: k.top + k.height + 20 };
  if (k.top - 20 - tinggi > 0) return { left, bottom: jepit(H - k.top + 20, 16, H - tinggi - 16) };
  return { left, bottom: 16 };
}
