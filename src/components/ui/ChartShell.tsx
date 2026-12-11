'use client';

/**
 * Pembungkus bersama semua grafik (revisi narasumber 2026-12, tugas Chart).
 *
 * Masalah yang diperbaiki: garis tren tampak "putus" dan ikut berubah saat
 * jendela diubah ukurannya. Penyebabnya, animasi menggambar garis memakai
 * `stroke-dasharray` + `pathLength="1"` yang **tetap terpasang** sesudah
 * animasi selesai. Pada garis dengan `vector-effect: non-scaling-stroke` di
 * SVG `preserveAspectRatio="none"`, Chromium menghitung pola putus-putus di
 * ruang layar sementara `pathLength` dinormalkan di ruang SVG, sehingga hanya
 * sebagian garis yang tergambar dan sisanya celah. Panjang celahnya bergantung
 * pada lebar grafik.
 *
 * Aturan yang dipegang di sini:
 * 1. Keadaan akhir grafik tidak memakai dasharray, mask, atau clip apa pun:
 *    sesudah animasi, gayanya dicabut sehingga yang tersisa adalah gambar
 *    statis yang sama dengan gambar tanpa animasi.
 * 2. Animasi hanya membuka tirai (`clip-path`/`mask`) di atas gambar yang
 *    sudah utuh, sekali per pemasangan, saat grafik pertama kali terlihat.
 * 3. Pengguna "kurangi gerak" langsung melihat keadaan akhir.
 * 4. Render pertama di klien sama dengan HTML server (fase `tunggu`), supaya
 *    tidak ada galat hidrasi. Lihat `useGerakAman` di `Animasi.tsx`.
 */
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';

/** Lama satu animasi grafik, dalam milidetik (spesifikasi: 600–800 ms). */
export const DURASI_GRAFIK = 750;

/** Kurva yang dipakai semua grafik: cepat di awal, mendarat lembut. */
export const KURVA_GRAFIK = 'cubic-bezier(.22,.61,.36,1)';

/**
 * - `tunggu`: belum terlihat; tirai tertutup.
 * - `jalan`: tirai sedang dibuka.
 * - `selesai`: gaya animasi dicabut; gambar statis.
 */
export type FaseGrafik = 'tunggu' | 'jalan' | 'selesai';

const useEfekSebelumLukis = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * Fase animasi satu grafik. `lama` adalah total waktu sampai elemen terakhir
 * selesai (durasi + jeda berurutan); sesudah itu fase menjadi `selesai`.
 */
export function useGrafikSekali<T extends Element>({ amount = 0.2, lama = DURASI_GRAFIK }: { amount?: number; lama?: number } = {}) {
  const ref = useRef<T>(null);
  const [fase, setFase] = useState<FaseGrafik>('tunggu');

  useEfekSebelumLukis(() => {
    const el = ref.current;
    const kurangi = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (kurangi || !el || typeof IntersectionObserver === 'undefined') {
      setFase('selesai');
      return;
    }

    let raf = 0;
    let waktu = 0;
    const io = new IntersectionObserver(
      (entri) => {
        if (!entri.some((e) => e.isIntersecting)) return;
        io.disconnect();
        // Satu frame dengan tirai tertutup harus sudah terlukis supaya
        // transisinya punya titik awal.
        raf = requestAnimationFrame(() => {
          setFase('jalan');
          waktu = window.setTimeout(() => setFase('selesai'), lama + 120);
        });
      },
      { threshold: amount },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      window.clearTimeout(waktu);
    };
    // Sekali per pemasangan: grafik tidak dianimasikan ulang saat data berubah.
  }, []);

  return { ref, fase };
}

/** Grafik di luar `ChartShell` (mis. di cetakan) langsung tampil statis. */
const KonteksFase = createContext<FaseGrafik>('selesai');

export function useFaseGrafik() {
  return useContext(KonteksFase);
}

/**
 * Bungkus satu grafik. Anak bisa berupa elemen biasa (batang membaca fase dari
 * konteks) atau fungsi `(fase) => ReactNode` bila pemanggil perlu memilih gaya.
 */
export function ChartShell({
  children,
  className,
  amount,
  lama,
}: {
  children: ReactNode | ((fase: FaseGrafik) => ReactNode);
  className?: string;
  amount?: number;
  lama?: number;
}) {
  const { ref, fase } = useGrafikSekali<HTMLDivElement>({ amount, lama });
  return (
    <div ref={ref} data-grafik={fase} className={cn('min-w-0', className)}>
      <KonteksFase.Provider value={fase}>{typeof children === 'function' ? children(fase) : children}</KonteksFase.Provider>
    </div>
  );
}

/**
 * Gaya tirai `clip-path`: tertutup di `tunggu`, dibuka di `jalan`, dicabut di
 * `selesai`. `tutup` dan `buka` harus berupa `inset()` yang dapat diinterpolasi.
 */
export function gayaTirai(fase: FaseGrafik, tutup: string, buka = 'inset(0 0 0 0)', jedaMs = 0): CSSProperties | undefined {
  if (fase === 'selesai') return undefined;
  if (fase === 'tunggu') return { clipPath: tutup };
  return { clipPath: buka, transition: `clip-path ${DURASI_GRAFIK}ms ${KURVA_GRAFIK} ${jedaMs}ms` };
}

/** Batang yang terbuka dari pangkalnya. Ukuran akhirnya terpasang sejak render pertama. */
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
  /** Jeda dalam detik, untuk efek berurutan. */
  delay?: number;
}) {
  const fase = useFaseGrafik();
  const akhir = `${Math.max(0, Math.min(100, panjang))}%`;
  const tutup = tegak ? 'inset(100% 0 0 0)' : 'inset(0 100% 0 0)';
  return (
    <span
      className={className}
      aria-hidden
      style={{ [tegak ? 'height' : 'width']: akhir, ...gayaTirai(fase, tutup, 'inset(0 0 0 0)', delay * 1000) }}
    />
  );
}
