import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtAngka } from '@/lib/format';
import { NADA_GRAD, type NadaKpi } from './Badge';
import { AngkaNaik } from './Animasi';
import { Reveal } from './Reveal';

/**
 * Kartu KPI standar (REV-B1). Dipakai di Dashboard, MPR, dan Analysis.
 *
 * Bentuk sebelumnya memakai strip warna tebal di tepi kiri dan ikon telanjang
 * di kanan atas; hasilnya terasa seperti tabel yang dipaksa jadi kartu. Sekarang:
 * ikon putih di dalam badge kotak-bulat bergradasi di kiri atas, label kecil di
 * atas angka, angka besar, dan keterangan persentase di bawah — urutan baca
 * dari atas ke bawah, bukan zigzag.
 *
 * Warna status hanya muncul pada badge ikonnya; kartu sendiri tetap putih,
 * bersudut bulat, dan berbayang lembut — tanpa garis berwarna yang tebal.
 */
export function KpiCard({
  label,
  nilai,
  ket,
  icon: Icon,
  nada,
  href,
  info,
  animasi = true,
  urutan = 0,
}: {
  label: string;
  nilai: number | string;
  ket?: string;
  icon: LucideIcon;
  nada?: NadaKpi;
  href?: string;
  /** Definisi singkat angka ini (MPR-01, DSH-01): jadi `title` sekaligus teks pembaca layar. */
  info?: string;
  /** Matikan hitung-naik bila angka bukan jumlah (mis. "3,7 hari"). */
  animasi?: boolean;
  /** Posisi kartu dalam grid; dipakai untuk jeda berurutan (REV-G1). */
  urutan?: number;
}) {
  const angka = typeof nilai === 'number';

  const isi = (
    <>
      {/* `--grad` diwarisi dari kelas nada di kartunya, jadi badge dan garis
          aksen tidak mungkin berbeda warna. */}
      <span className="badge-ikon inline-flex size-11 items-center justify-center rounded-[14px] shadow-kartu" aria-hidden>
        <Icon className="size-[22px] text-primary-foreground" aria-hidden strokeWidth={2.2} />
      </span>

      {/*
        REV-H2: label selalu KAPITAL, dengan sedikit letter-spacing. `uppercase`
        hanya mengubah tampilan, bukan teksnya — pembaca layar dan uji yang
        mencari "Hari ini" tetap menemukannya.
      */}
      <span className="mt-3 block text-meta font-semibold uppercase tracking-[0.06em] text-muted-foreground">{label}</span>

      <span className="angka-rata mt-0.5 block text-h1 font-bold leading-tight desktop:text-angka">
        {angka ? (animasi ? <AngkaNaik nilai={nilai} /> : fmtAngka(nilai)) : nilai}
      </span>

      {ket && <span className="mt-1 block text-meta text-muted-foreground">{ket}</span>}
      {info && <span className="sr-only">{info}</span>}
    </>
  );

  // Nada memberi kartu garis aksen tipis di tepi atas — warna yang sama dengan
  // badge ikonnya, hanya sebagai penegas, bukan bingkai tebal (REV-H2).
  const kelas = cn(
    'relative block h-full overflow-hidden rounded-kartu border border-border bg-card p-4 shadow-kartu transition-[transform,box-shadow,border-color] duration-200 desktop:p-5',
    nada && [NADA_GRAD[nada], 'aksen-atas'],
  );

  const jeda = Math.min(urutan, 7) * 0.05;

  return href ? (
    <Reveal delay={jeda}>
      <Link
        href={href}
        scroll={false}
        data-kpi={label}
        title={info}
        className={cn(
          kelas,
          'hover:-translate-y-0.5 hover:border-primary hover:shadow-pop motion-reduce:hover:translate-y-0',
        )}
      >
        {isi}
      </Link>
    </Reveal>
  ) : (
    <Reveal delay={jeda}>
      <div
        data-kpi={label}
        title={info}
        className={cn(kelas, 'hover:-translate-y-0.5 hover:shadow-pop motion-reduce:hover:translate-y-0')}
      >
        {isi}
      </div>
    </Reveal>
  );
}
