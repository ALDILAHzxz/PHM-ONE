'use client';

/** Grafik ringan (HTML/SVG). Setiap elemen adalah tautan ke panel. */
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { fmtAngka, fmtPersen, fmtTanggal, fmtTanggalPendek } from '@/lib/format';
import { NADA_LATAR, type NadaBadge } from './Badge';
import { AngkaNaik, BatangTumbuh, DURASI_GRAFIK, useTampil } from './Animasi';

export interface Batang {
  key: string;
  label: string;
  n: number;
  href?: string;
}

const CHART_BG = ['bg-chart-1', 'bg-chart-2', 'bg-chart-3', 'bg-chart-4', 'bg-chart-5', 'bg-chart-6', 'bg-chart-7'];

/**
 * CHT-01: batang kategori/departemen/mesin diberi warna berbeda per batang.
 * Satu warna untuk semuanya membuat tujuh batang terbaca sebagai satu
 * kelompok. `satuWarna` dipakai bila deretnya memang satu makna (mis. status),
 * dan `warna` menggeser titik mulai palet supaya dua grafik bersebelahan tidak
 * mulai dari warna yang sama.
 */
export function BarH({ data, warna = 0, satuan = 'laporan', satuWarna = false }: { data: Batang[]; warna?: number; satuan?: string; satuWarna?: boolean }) {
  const maks = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((n, d) => n + d.n, 0);
  if (data.length === 0) return <p className="text-meta text-muted-foreground">Belum ada data.</p>;
  return (
    <ul className="space-y-1">
      {data.map((d, i) => {
        const bagian = total ? (d.n / total) * 100 : 0;
        const judul = `${d.label}: ${fmtAngka(d.n)} ${satuan}${total ? ` · ${fmtPersen(bagian)} dari ${fmtAngka(total)}` : ''}`;
        const isi = (
          <>
            <span className="truncate text-meta">{d.label}</span>
            <span className="h-5 overflow-hidden rounded bg-muted">
              <BatangTumbuh
                panjang={Math.max(d.n > 0 ? 2 : 0, (d.n / maks) * 100)}
                delay={i * 0.05}
                className={cn('block h-full rounded', CHART_BG[(satuWarna ? warna : warna + i) % 7])}
              />
            </span>
            <span className="angka-rata text-right text-meta font-semibold">
              {fmtAngka(d.n)}
              <span className="sr-only"> {satuan}</span>
            </span>
          </>
        );
        const kelas = 'grid min-h-11 grid-cols-[minmax(5.5rem,9rem)_1fr_2.75rem] items-center gap-3 rounded-kontrol px-1.5 desktop:min-h-9';
        return (
          <li key={d.key}>
            {d.href ? (
              <Link href={d.href} scroll={false} title={judul} aria-label={`${judul}. Buka daftar.`} className={cn(kelas, 'hover:bg-accent')}>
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
  );
}

export interface Irisan extends Batang {
  nada: NadaBadge;
}

/**
 * REV-G2: cincin digambar melingkar dari 0°, satu irisan demi satu irisan.
 *
 * Yang dianimasikan `stroke-dasharray`, bukan `stroke-dashoffset`: offset
 * menahan posisi awal tiap irisan (akumulasi irisan sebelumnya), jadi
 * memanjangkan dasharray membuat setiap busur tumbuh dari titik mulainya
 * sendiri. Jeda berurutan membuatnya terbaca sebagai satu garis yang
 * mengelilingi cincin.
 */
export function Donat({ data, tengah }: { data: Irisan[]; tengah: string }) {
  const total = data.reduce((n, d) => n + d.n, 0);
  const R = 42;
  const K = 2 * Math.PI * R;
  const { ref, jalan, diam } = useTampil<HTMLDivElement>(0.3);
  const isi = data.filter((d) => d.n > 0);
  const jedaIrisan = isi.length ? DURASI_GRAFIK / Math.max(4, isi.length) : 0;
  let geser = 0;
  return (
    <div ref={ref} className="flex flex-col items-center gap-5 sm:flex-row">
      <div className="relative size-44 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" strokeWidth="14" stroke="var(--muted)" />
          {isi.map((d, i) => {
            const panjang = (d.n / Math.max(1, total)) * K;
            const akhir = Math.max(0, panjang - 0.8);
            const el = (
              <circle
                key={d.key}
                cx="50"
                cy="50"
                r={R}
                fill="none"
                strokeWidth="14"
                stroke={`var(--status-${d.nada})`}
                strokeDasharray={jalan ? `${akhir} ${K}` : `0 ${K}`}
                strokeDashoffset={-geser}
                style={
                  diam
                    ? undefined
                    : { transition: `stroke-dasharray ${DURASI_GRAFIK}ms cubic-bezier(.22,.61,.36,1) ${i * jedaIrisan}ms` }
                }
              />
            );
            geser += panjang;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="angka-rata text-angka font-bold">
            <AngkaNaik nilai={total} />
          </span>
          <span className="text-meta text-muted-foreground">{tengah}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 flex-1 space-y-0.5">
        {data.map((d, i) => {
          const isi = (
            <>
              <span className={cn('size-3 shrink-0 rounded-pil', NADA_LATAR[d.nada])} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-meta">{d.label}</span>
              <span className="angka-rata text-meta font-semibold">{fmtAngka(d.n)}</span>
              <span className="angka-rata w-14 text-right text-meta text-muted-foreground">{fmtPersen(total ? (d.n / total) * 100 : 0)}</span>
            </>
          );
          const kelas = 'flex min-h-11 items-center gap-2.5 rounded-kontrol px-2 desktop:min-h-9';
          const judul = `${d.label}: ${fmtAngka(d.n)} dari ${fmtAngka(total)} (${fmtPersen(total ? (d.n / total) * 100 : 0)})`;
          return (
            <li
              key={d.key}
              title={judul}
              // Legenda muncul bertahap mengikuti irisan yang sedang digambar.
              style={
                diam
                  ? undefined
                  : { opacity: jalan ? 1 : 0, transition: `opacity 320ms ease-out ${i * 70}ms` }
              }
            >
              {d.href ? (
                <Link href={d.href} scroll={false} aria-label={`${judul}. Buka daftar.`} className={cn(kelas, 'hover:bg-accent')}>
                  {isi}
                </Link>
              ) : (
                <div className={kelas}>{isi}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Tren harian. Label dan titik adalah HTML (bukan teks SVG) supaya ukurannya
 * tetap terbaca di HP; hanya garis yang diregangkan.
 */
export function Garis({ data, label }: { data: { tanggal: string; n: number; href?: string }[]; label: string }) {
  const { ref, jalan, diam } = useTampil<HTMLElement>(0.25);
  const langkah = Math.ceil(Math.max(4, ...data.map((d) => d.n)) / 4);
  const atas = langkah * 4;
  const x = (i: number) => (data.length > 1 ? (i / (data.length - 1)) * 100 : 50);
  const y = (n: number) => (1 - n / atas) * 100;
  const garis = data.map((d, i) => `${x(i).toFixed(2)},${y(d.n).toFixed(2)}`).join(' ');
  const tanda = [0, Math.floor((data.length - 1) / 2), data.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  return (
    <figure ref={ref} aria-label={label} className="min-w-0">
      <div className="flex gap-2">
        <div className="angka-rata relative h-44 w-7 shrink-0 text-right text-th text-muted-foreground" aria-hidden>
          {[0, 1, 2, 3, 4].map((k) => (
            <span key={k} className="absolute right-0 -translate-y-1/2" style={{ top: `${y(k * langkah)}%` }}>
              {k * langkah}
            </span>
          ))}
        </div>
        <div className="relative h-44 min-w-0 flex-1">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {[0, 1, 2, 3, 4].map((k) => (
              <line key={k} x1="0" x2="100" y1={y(k * langkah)} y2={y(k * langkah)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
            ))}
            {/* Area memudar masuk setelah garisnya hampir selesai digambar. */}
            <polygon
              points={`${x(0)},100 ${garis} ${x(data.length - 1)},100`}
              fill="var(--chart-1)"
              opacity={jalan ? 0.1 : 0}
              style={diam ? undefined : { transition: `opacity 420ms ease-out ${DURASI_GRAFIK * 0.55}ms` }}
            />
            {/*
              `pathLength="1"` menormalkan panjang garis menjadi 1 berapa pun
              jumlah titiknya, sehingga dasharray/offset 1→0 menggambar garis
              dari kiri ke kanan tanpa perlu mengukur panjang sebenarnya.
            */}
            <polyline
              points={garis}
              fill="none"
              stroke="var(--chart-1)"
              strokeWidth="2"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={jalan ? 0 : 1}
              style={diam ? undefined : { transition: `stroke-dashoffset ${DURASI_GRAFIK}ms cubic-bezier(.33,.1,.3,1)` }}
            />
          </svg>
          {data.map((d, i) => {
            const gaya = {
              left: `${x(i)}%`,
              top: `${y(d.n)}%`,
              // Titik menyusul garis: muncul tepat saat garis melewatinya.
              ...(diam
                ? {}
                : {
                    opacity: jalan ? 1 : 0,
                    transition: `opacity 220ms ease-out ${
                      data.length > 1 ? (i / (data.length - 1)) * DURASI_GRAFIK : 0
                    }ms`,
                  }),
            };
            const judul = `${fmtTanggal(d.tanggal)}: ${d.n} laporan`;
            return d.href && d.n > 0 ? (
              <Link
                key={d.tanggal}
                href={d.href}
                scroll={false}
                title={judul}
                aria-label={`${judul}. Buka daftar.`}
                style={gaya}
                className="group absolute flex h-11 w-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              >
                <span className="size-2 rounded-pil bg-chart-1 transition-transform group-hover:scale-150" />
              </Link>
            ) : (
              <span key={d.tanggal} title={judul} style={gaya} className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-pil bg-chart-1" />
            );
          })}
        </div>
      </div>
      <div className="mt-2 flex justify-between pl-9 text-th text-muted-foreground" aria-hidden>
        {tanda.map((i) => (
          <span key={i}>{data[i] && fmtTanggalPendek(data[i].tanggal)}</span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.tanggal}>
              <th scope="row">{fmtTanggal(d.tanggal)}</th>
              <td>{d.n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
