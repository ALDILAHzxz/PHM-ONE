'use client';

import Link from 'next/link';
import { cn } from '@/lib/cn';
import { fmtAngka, fmtPersen } from '@/lib/format';
import type { Batang } from './Charts';
import { BatangTumbuh, ChartShell, DURASI_GRAFIK } from './ChartShell';

const CHART_BG = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6', 'bg-chart-7'];

/**
 * Diagram batang vertikal (REV-B2), dipakai untuk "Top kategori".
 *
 * Sebelumnya dashboard menampilkan dua grafik batang mendatar bersebelahan,
 * sehingga keduanya terbaca sebagai satu blok yang sama. Yang satu kini tegak,
 * sehingga perbedaannya langsung terlihat.
 *
 * Nilai dicetak di atas batang, bukan hanya di tooltip: angka harus bisa dibaca
 * tanpa menunjuk, termasuk di layar sentuh.
 */
export function BarV({
  data,
  warna = 0,
  satuan = 'laporan',
  tinggi = 180,
}: {
  data: Batang[];
  warna?: number;
  satuan?: string;
  /** Tinggi area batang dalam piksel. */
  tinggi?: number;
}) {
  if (data.length === 0) return <p className="text-meta text-muted-foreground">Belum ada data.</p>;

  const maks = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((n, d) => n + d.n, 0);

  return (
    <ChartShell lama={DURASI_GRAFIK + (data.length - 1) * 60}>
      <ul
        className="flex items-end gap-2 overflow-x-auto pb-1 tanpa-gulir"
        style={{ minHeight: tinggi + 56 }}
      >
        {data.map((d, i) => {
          const persen = (d.n / maks) * 100;
          const judul = `${d.label}: ${fmtAngka(d.n)} ${satuan}${total ? ` · ${fmtPersen((d.n / total) * 100)} dari ${fmtAngka(total)}` : ''}`;

          const isi = (
            <>
              <span className="angka-rata mb-1 block text-th font-bold">{fmtAngka(d.n)}</span>

              {/* Rel setinggi tetap supaya batang tumbuh tanpa menggeser tata letak. */}
              <span className="flex w-full items-end justify-center" style={{ height: tinggi }}>
                <BatangTumbuh
                  tegak
                  panjang={Math.max(d.n > 0 ? 3 : 0, persen)}
                  delay={i * 0.06}
                  className={cn('block w-full max-w-10 rounded-t', CHART_BG[(warna + i) % 7])}
                />
              </span>

              <span className="mt-1.5 line-clamp-2 min-h-8 w-full break-words text-center text-th leading-tight text-muted-foreground">
                {d.label}
              </span>
            </>
          );

          const kelas = 'flex w-full min-w-16 flex-col items-center rounded-kontrol px-1 pt-1';

          return (
            <li key={d.key} className="min-w-16 flex-1">
              {d.href ? (
                <Link
                  href={d.href}
                  scroll={false}
                  title={judul}
                  aria-label={`${judul}. Buka daftar.`}
                  className={cn(kelas, 'hover:bg-accent')}
                >
                  {isi}
                </Link>
              ) : (
                <div className={kelas} title={judul}>
                  {isi}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </ChartShell>
  );
}
