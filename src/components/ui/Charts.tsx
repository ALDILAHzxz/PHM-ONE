'use client';

/** Grafik ringan (HTML/SVG). Setiap elemen adalah tautan ke panel. */
import Link from 'next/link';
import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { fmtAngka, fmtPersen, fmtTanggal, fmtTanggalPendek } from '@/lib/format';
import { NADA_LATAR, type NadaBadge } from './Badge';
import { AngkaNaik } from './Animasi';
import { BatangTumbuh, ChartShell, DURASI_GRAFIK, gayaTirai, type FaseGrafik } from './ChartShell';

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
    <ChartShell lama={DURASI_GRAFIK + (data.length - 1) * 50}>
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
    </ChartShell>
  );
}

export interface Irisan extends Batang {
  nada: NadaBadge;
}

/**
 * Satu irisan cincin sebagai bidang terisi (bukan garis putus-putus).
 * Sudut dalam derajat, 0° di atas, searah jarum jam.
 */
function irisanCincin(awal: number, akhir: number, luar = 49, dalam = 35): string {
  const titik = (r: number, sudut: number) => {
    const t = ((sudut - 90) * Math.PI) / 180;
    return `${(50 + r * Math.cos(t)).toFixed(3)} ${(50 + r * Math.sin(t)).toFixed(3)}`;
  };
  const besar = akhir - awal > 180 ? 1 : 0;
  return [
    `M ${titik(luar, awal)}`,
    `A ${luar} ${luar} 0 ${besar} 1 ${titik(luar, akhir)}`,
    `L ${titik(dalam, akhir)}`,
    `A ${dalam} ${dalam} 0 ${besar} 0 ${titik(dalam, awal)}`,
    'Z',
  ].join(' ');
}

/** Celah tipis antar irisan, dalam derajat (setara celah 0,8 satuan pada versi lama). */
const CELAH_IRISAN = 1;

/**
 * Tirai cincin: kerucut yang menyapu dari 0° ke 360°. `--sapu` didaftarkan
 * dengan `@property` di globals.css supaya dapat ditransisikan; peramban
 * tanpa `@property` langsung melompat ke keadaan akhir (cincin utuh).
 */
function gayaSapu(fase: FaseGrafik): CSSProperties | undefined {
  if (fase === 'selesai') return undefined;
  const mask = 'conic-gradient(#000 var(--sapu), transparent 0)';
  return {
    ['--sapu' as string]: fase === 'jalan' ? '360deg' : '0deg',
    maskImage: mask,
    WebkitMaskImage: mask,
    transition: fase === 'jalan' ? `--sapu ${DURASI_GRAFIK}ms cubic-bezier(.33,.1,.3,1)` : undefined,
  };
}

/**
 * REV-G2 + revisi 2026-12: cincin digambar melingkar dari 0°.
 *
 * Irisan adalah bidang `<path>` yang utuh sejak render pertama. Yang
 * dianimasikan hanya tirai `mask` di atasnya, lalu tirai itu dicabut: keadaan
 * akhir tidak memakai `stroke-dasharray` sama sekali, jadi tidak ada irisan
 * yang bisa tampak terpotong.
 */
export function Donat({ data, tengah }: { data: Irisan[]; tengah: string }) {
  const total = data.reduce((n, d) => n + d.n, 0);
  const isi = data.filter((d) => d.n > 0);
  const celah = isi.length > 1 ? CELAH_IRISAN : 0;
  let sudut = 0;
  return (
    <ChartShell amount={0.3} lama={DURASI_GRAFIK} className="flex flex-col items-center gap-5 sm:flex-row">
      {(fase) => (
        <>
          <div className="relative size-44 shrink-0">
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" aria-hidden>
              <circle cx="50" cy="50" r="42" fill="none" strokeWidth="14" stroke="var(--muted)" />
            </svg>
            {/* Tirai dipasang pada <svg> (kotak HTML), bukan pada <g>: mask CSS pada elemen di dalam SVG tidak andal antarperamban. */}
            <svg viewBox="0 0 100 100" className="absolute inset-0 size-full" style={gayaSapu(fase)} aria-hidden data-cincin>
              {isi.map((d) => {
                const lebar = (d.n / Math.max(1, total)) * 360;
                const awal = sudut;
                sudut += lebar;
                const warna = `var(--status-${d.nada})`;
                // Satu irisan penuh tidak bisa digambar sebagai busur (titik awal = akhir).
                return lebar >= 359.99 ? (
                  <circle key={d.key} cx="50" cy="50" r="42" fill="none" strokeWidth="14" stroke={warna} />
                ) : (
                  <path key={d.key} d={irisanCincin(awal + celah / 2, Math.max(awal + celah / 2, awal + lebar - celah / 2))} fill={warna} />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="angka-rata text-angka font-bold">
                {/* Sesudah grafik selesai, angka akhirnya dipasang statis: hitung-naik yang
                    pemicunya terlewat (gulir melompat) tidak boleh tertinggal di 0. */}
                {fase === 'selesai' ? fmtAngka(total) : <AngkaNaik nilai={total} />}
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
                  // Legenda muncul bertahap mengikuti sapuan cincin; sesudahnya gaya dicabut.
                  style={
                    fase === 'selesai'
                      ? undefined
                      : { opacity: fase === 'jalan' ? 1 : 0, transition: `opacity 320ms ease-out ${i * 70}ms` }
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
        </>
      )}
    </ChartShell>
  );
}

/**
 * Tren harian. Label dan titik adalah HTML (bukan teks SVG) supaya ukurannya
 * tetap terbaca di HP; hanya garis yang diregangkan.
 *
 * Revisi 2026-12: garis tidak lagi memakai `pathLength` + `stroke-dasharray`.
 * Kombinasi itu dengan `vector-effect: non-scaling-stroke` membuat garis
 * tergambar sebagian dan "putus" begitu lebarnya berubah. Sekarang garis, area,
 * dan titik selalu utuh; animasinya hanya tirai `clip-path` kiri→kanan yang
 * dicabut sesudah selesai.
 */
export function Garis({
  data,
  label,
  jarangkanNol = false,
}: {
  data: { tanggal: string; n: number; href?: string }[];
  label: string;
  /** Rentang panjang (> 62 hari): titik bernilai 0 tidak digambar. Dipakai tren Dashboard. */
  jarangkanNol?: boolean;
}) {
  const langkah = Math.ceil(Math.max(4, ...data.map((d) => d.n)) / 4);
  const atas = langkah * 4;
  const x = (i: number) => (data.length > 1 ? (i / (data.length - 1)) * 100 : 50);
  const y = (n: number) => (1 - n / atas) * 100;
  const garis = data.map((d, i) => `${x(i).toFixed(2)},${y(d.n).toFixed(2)}`).join(' ');
  // Sumbu X selalu tiga label (awal, tengah, akhir) berapa pun panjang rentangnya.
  const tanda = [0, Math.floor((data.length - 1) / 2), data.length - 1].filter((v, i, a) => a.indexOf(v) === i);
  // Rentang panjang (revisi tahap 2, 3): titik bernilai 0 tidak digambar supaya garis tetap terbaca.
  const padat = jarangkanNol && data.length > 62;
  return (
    <ChartShell amount={0.25}>
      {(fase) => (
        <figure aria-label={label} className="min-w-0">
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
              </svg>
              {/* Hanya data yang ditirai; kisi tetap terlihat sejak awal. */}
              <div
                className="absolute inset-0"
                data-tirai-garis
                style={gayaTirai(fase, 'inset(-12px calc(100% + 12px) -12px -12px)', 'inset(-12px -12px -12px -12px)')}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
                  <polygon points={`${x(0)},100 ${garis} ${x(data.length - 1)},100`} fill="var(--chart-1)" opacity={0.1} />
                  <polyline
                    points={garis}
                    fill="none"
                    stroke="var(--chart-1)"
                    strokeWidth="2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {data.map((d, i) => {
                  const gaya = { left: `${x(i)}%`, top: `${y(d.n)}%` };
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
                  ) : padat && d.n === 0 ? null : (
                    <span key={d.tanggal} title={judul} style={gaya} className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-pil bg-chart-1" />
                  );
                })}
              </div>
            </div>
          </div>
          {/* Satu titik (mis. "Tren hari ini") digambar di tengah, jadi labelnya juga di tengah. */}
          <div className={cn('mt-2 flex pl-9 text-th text-muted-foreground', data.length === 1 ? 'justify-center' : 'justify-between')} aria-hidden>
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
      )}
    </ChartShell>
  );
}
