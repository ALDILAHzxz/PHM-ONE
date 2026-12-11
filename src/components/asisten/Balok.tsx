'use client';

/**
 * Perender blok jawaban. Memakai token dan komponen Proto yang sudah ada —
 * kartu, lencana, grafik — supaya jawaban Bheesa terlihat sebagai bagian dari
 * aplikasi, bukan tempelan dengan tema sendiri.
 *
 * Semua teks dirender sebagai teks React; tidak ada `dangerouslySetInnerHTML`.
 * Deskripsi DPR dan catatan adalah masukan pengguna, jadi diperlakukan sebagai
 * data, bukan perintah (SPEC §6).
 */
import Link from 'next/link';
import { createContext, useContext, useState } from 'react';
import { BookOpen, ChevronDown, CircleAlert, Clock, Database, ExternalLink, Info, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtJam, fmtTanggal } from '@/lib/format';
import type { Blok, Nada } from '@/lib/asisten/jawaban';
import { chipDariServer, type ChipSaran } from '@/lib/asisten/chip';
import { Badge, type NadaBadge } from '../ui/Badge';
import { isPriority, PriorityBadge } from '../ui/PriorityBadge';
import { BarH, Garis } from '../ui/Charts';

const LENCANA: Record<Nada, NadaBadge> = {
  netral: 'cancelled',
  aman: 'completed',
  perhatian: 'progress',
  kritis: 'overdue',
  info: 'open',
};

const GARIS: Record<Nada, string> = {
  netral: 'bg-primary-solid',
  aman: 'bg-status-completed',
  perhatian: 'bg-status-progress',
  kritis: 'bg-status-overdue',
  info: 'bg-status-open',
};

const TEKS: Record<Nada, string> = {
  netral: 'text-foreground',
  aman: 'text-status-completed-strong',
  perhatian: 'text-status-progress-strong',
  kritis: 'text-status-overdue-strong',
  info: 'text-status-open-strong',
};

/** Dikirim chip: prompt untuk server, label untuk gelembung pertanyaan. */
export type KirimChip = (prompt: string, label?: string) => void;

/**
 * `true` selagi Bheesa menyiapkan jawaban. Semua chip di bawah penyedia ini
 * dimatikan, supaya klik kedua tidak hilang diam-diam (dulu `kirim` menolak
 * tanpa tanda apa pun dan chip terlihat "tidak bereaksi").
 */
export const SibukChip = createContext(false);

export function DaftarBlok({ blok, onChip }: { blok: Blok[]; onChip: KirimChip }) {
  return (
    <div className="space-y-3">
      {blok.map((b, i) => (
        <SatuBlok key={`${b.type}-${i}`} blok={b} onChip={onChip} />
      ))}
    </div>
  );
}

function SatuBlok({ blok: b, onChip }: { blok: Blok; onChip: KirimChip }) {
  switch (b.type) {
    case 'ringkasan':
      return (
        <div className="relative overflow-hidden rounded-kartu border border-border bg-card p-3.5 pl-4 shadow-kartu">
          <span className={cn('absolute inset-y-0 left-0 w-1', GARIS[b.nada])} aria-hidden />
          {b.label && (
            <Badge nada={LENCANA[b.nada]} className="mb-1.5">
              {b.label}
            </Badge>
          )}
          <p className="text-body">{b.teks}</p>
        </div>
      );

    case 'teks':
      return (
        <div className="space-y-2">
          {b.paragraf.map((p, i) => (
            <p key={i} className="text-body">
              {p}
            </p>
          ))}
        </div>
      );

    case 'kpi':
      return (
        <ul className="grid grid-cols-2 gap-2">
          {b.kartu.map((k) => {
            const isi = (
              <>
                <span className={cn('absolute inset-y-0 left-0 w-1', GARIS[k.nada])} aria-hidden />
                <span className="block text-th font-semibold text-muted-foreground">{k.label}</span>
                <span className={cn('angka-rata mt-0.5 block text-h2 font-bold desktop:text-h1', TEKS[k.nada])}>{k.nilai}</span>
                {k.ket && <span className="mt-0.5 block text-th text-muted-foreground">{k.ket}</span>}
              </>
            );
            const kelas = 'relative block h-full overflow-hidden rounded-kartu border border-border bg-card p-3 pl-3.5';
            return (
              <li key={k.label}>
                {k.href ? (
                  <Link href={k.href} className={cn(kelas, 'transition-colors hover:border-primary hover:bg-accent')}>
                    {isi}
                  </Link>
                ) : (
                  <div className={kelas}>{isi}</div>
                )}
              </li>
            );
          })}
        </ul>
      );

    case 'filter':
      return (
        <ul className="flex flex-wrap gap-1.5">
          {b.chips.map((c) => (
            <li
              key={`${c.label}-${c.nilai}`}
              className="inline-flex min-h-7 items-center gap-1 rounded-pil border border-border bg-muted px-2.5 text-th"
            >
              <span className="font-semibold text-muted-foreground">{c.label}:</span>
              <span>{c.nilai}</span>
            </li>
          ))}
        </ul>
      );

    case 'tabel':
      return (
        <figure className="overflow-hidden rounded-kartu border border-border bg-card shadow-kartu">
          {b.judul && <figcaption className="border-b border-border px-3 py-2 text-formlabel font-semibold">{b.judul}</figcaption>}
          <div className="max-h-96 overflow-auto">
            <table className="w-full border-collapse text-meta">
              <thead className="sticky top-0 bg-muted">
                <tr>
                  {b.kolom.map((k) => (
                    <th key={k.label} scope="col" className={cn('whitespace-nowrap px-3 py-2 text-th font-semibold', k.angka ? 'text-right' : 'text-left')}>
                      {k.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {b.baris.map((r, i) => (
                  <tr key={i} className="border-t border-border align-top">
                    {r.sel.map((sel, j) => (
                      <td key={j} className={cn('px-3 py-2', b.kolom[j]?.angka && 'angka-rata text-right')}>
                        {j === 0 && r.href ? (
                          <Link href={r.href} className="font-semibold text-primary underline underline-offset-2">
                            {sel}
                          </Link>
                        ) : (
                          sel
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {b.lihatSemua && (
            <div className="border-t border-border px-3 py-2">
              <Link href={b.lihatSemua.href} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-primary">
                <ExternalLink className="size-4" aria-hidden />
                {b.lihatSemua.label}
              </Link>
            </div>
          )}
        </figure>
      );

    case 'tren':
      return (
        <div className="rounded-kartu border border-border bg-card p-3 shadow-kartu">
          <p className="mb-1 text-formlabel font-semibold">{b.judul}</p>
          <Garis data={b.titik} label={b.judul} />
          <p className="mt-2 text-th text-muted-foreground">{b.uraian}</p>
        </div>
      );

    case 'batang':
      return (
        <div className="rounded-kartu border border-border bg-card p-3 shadow-kartu">
          <p className="mb-1 text-formlabel font-semibold">{b.judul}</p>
          <BarH data={b.data} satuan={b.satuan} />
          <p className="mt-2 text-th text-muted-foreground">{b.uraian}</p>
        </div>
      );

    case 'item':
      return (
        <div className="space-y-2">
          <p className="text-formlabel font-semibold">{b.judul}</p>
          {b.grup.map((g) => (
            <section key={g.label} className="space-y-1.5">
              <p className="text-th font-semibold uppercase tracking-wide text-muted-foreground">
                {g.label} · {g.ringkas}
              </p>
              <ul className="space-y-1.5">
                {g.items.map((it) => {
                  const isi = (
                    <>
                      <span className={cn('absolute inset-y-0 left-0 w-1', GARIS[it.nada])} aria-hidden />
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="text-formlabel font-semibold">{it.id}</span>
                        {/* Prioritas memakai badge prioritas yang sama dengan halaman lain. */}
                        {it.lencana.map((l) =>
                          isPriority(l) ? (
                            <PriorityBadge key={l} priority={l} />
                          ) : (
                            <Badge key={l} nada={LENCANA[it.nada]}>
                              {l}
                            </Badge>
                          ),
                        )}
                      </span>
                      <span className="mt-0.5 block text-meta">{it.judul}</span>
                      <span className="mt-0.5 block text-th text-muted-foreground">{it.meta}</span>
                      <span className="mt-0.5 block text-th text-muted-foreground">{it.status}</span>
                    </>
                  );
                  const kelas = 'relative block overflow-hidden rounded-kartu border border-border bg-card p-3 pl-4 shadow-kartu';
                  return (
                    <li key={it.id}>
                      {it.href ? (
                        <Link href={it.href} className={cn(kelas, 'transition-colors hover:border-primary hover:bg-accent')}>
                          {isi}
                        </Link>
                      ) : (
                        <div className={kelas}>{isi}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {b.lihatSemua && (
            <Link href={b.lihatSemua.href} className="inline-flex min-h-11 items-center gap-1.5 text-meta font-semibold text-primary">
              <ExternalLink className="size-4" aria-hidden />
              {b.lihatSemua.label}
            </Link>
          )}
        </div>
      );

    case 'sumber':
      return <Sumber blok={b} />;

    case 'klarifikasi':
      return (
        <div className="rounded-kartu border border-border bg-card p-3.5 shadow-kartu">
          <p className="flex items-start gap-2 text-body">
            <Info className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <span>{b.pertanyaan}</span>
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {/* Kunci memuat indeks: dua chip dengan `kirim` sama sudah dibuang
                di server, tapi kunci yang unik membuat React tidak pernah lagi
                diam-diam membuang salah satu chip bila itu terlewat. */}
            {b.opsi.map(chipDariServer).map((c) => (
              <li key={c.id}>
                <Chip chip={c} onPilih={onChip} />
              </li>
            ))}
          </ul>
          {b.catatan && <p className="mt-2 text-th text-muted-foreground">{b.catatan}</p>}
        </div>
      );

    case 'belum':
      return (
        <div className="rounded-kartu border border-status-progress bg-status-progress-soft p-3.5">
          <p className="flex items-start gap-2 text-body font-semibold text-status-progress-strong">
            <TriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
            <span>{b.pesan}</span>
          </p>
          {b.alternatif && <p className="mt-1.5 text-meta">{b.alternatif}</p>}
          {b.tersedia.length > 0 && (
            <p className="mt-1.5 text-meta text-muted-foreground">Yang tersedia untuk Anda: {b.tersedia.join(', ')}.</p>
          )}
        </div>
      );

    case 'lanjutan':
      return (
        <ul className="flex flex-wrap gap-1.5">
          {b.chips.map(chipDariServer).map((c) => (
            <li key={c.id}>
              <Chip chip={c} onPilih={onChip} />
            </li>
          ))}
        </ul>
      );

    case 'catatan':
      return (
        <p
          className={cn(
            'flex items-start gap-2 rounded-kontrol border px-3 py-2 text-meta',
            b.nada === 'kritis'
              ? 'border-status-overdue bg-status-overdue-soft text-status-overdue-strong'
              : 'border-status-progress bg-status-progress-soft text-status-progress-strong',
          )}
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{b.teks}</span>
        </p>
      );

    case 'tautan':
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-th font-semibold text-muted-foreground">{b.judul}:</span>
          {b.tautan.map((t) => (
            <Link
              key={t.url}
              href={t.url}
              className="inline-flex min-h-9 items-center gap-1 rounded-pil border border-primary bg-card px-2.5 text-meta font-semibold text-primary hover:bg-accent"
            >
              <ExternalLink className="size-3.5" aria-hidden />
              {t.id}
            </Link>
          ))}
        </div>
      );
  }
}

/**
 * Satu chip saran. Selalu `type="button"`: chip yang berada di dalam `<form>`
 * tanpa tipe akan men-submit form dan memuat ulang halaman.
 */
export function Chip({ chip, onPilih }: { chip: ChipSaran; onPilih: KirimChip }) {
  const sibuk = useContext(SibukChip);
  return (
    <button
      type="button"
      data-chip={chip.id}
      disabled={sibuk}
      onClick={() => {
        if (!sibuk) onPilih(chip.prompt, chip.label);
      }}
      className="inline-flex min-h-9 items-center rounded-pil border border-primary bg-card px-3 text-left text-meta font-semibold text-primary transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-card"
    >
      {chip.label}
    </button>
  );
}

/** Sumber, waktu pengambilan, mode data, dan definisi metrik yang bisa dibuka. */
function Sumber({ blok: b }: { blok: Extract<Blok, { type: 'sumber' }> }) {
  const [buka, setBuka] = useState(false);
  return (
    <div className="rounded-kontrol border border-border bg-muted px-3 py-2">
      <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-th text-muted-foreground">
        <li className="inline-flex items-center gap-1">
          <Database className="size-3.5" aria-hidden />
          Sumber: <span className="font-semibold text-foreground">{b.sumber}</span>
        </li>
        <li className="inline-flex items-center gap-1">
          <Clock className="size-3.5" aria-hidden />
          Diambil {fmtTanggal(b.diambil)}, {fmtJam(b.diambil)} WIB
        </li>
        <li>
          Periode {fmtTanggal(b.periode.from)} – {fmtTanggal(b.periode.to)}
        </li>
        <li>Lingkup {b.lingkup}</li>
        {b.demo && (
          <li>
            <Badge nada="progress">DEMO</Badge>
          </li>
        )}
        {b.sintetis && (
          <li>
            <Badge nada="rejected">SIMULASI</Badge>
          </li>
        )}
      </ul>
      {b.metrik.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setBuka((x) => !x)}
            aria-expanded={buka}
            className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-th font-semibold text-primary"
          >
            <BookOpen className="size-3.5" aria-hidden />
            Definisi metrik
            <ChevronDown className={cn('size-3.5 transition-transform', buka && 'rotate-180')} aria-hidden />
          </button>
          {buka && (
            <dl className="mt-1 space-y-2 border-t border-border pt-2 text-th">
              {b.metrik.map((m) => (
                <div key={m.nama}>
                  <dt className="font-semibold">
                    {m.nama} <span className="font-normal text-muted-foreground">· versi {m.versi} · satuan {m.satuan}</span>
                  </dt>
                  <dd className="text-muted-foreground">
                    {m.rumus}
                    {m.pembilang !== undefined && m.penyebut !== undefined && (
                      <>
                        {' '}
                        Pembilang {m.pembilang} dibagi penyebut {m.penyebut}
                        {m.penyebutLabel ? ` (${m.penyebutLabel})` : ''}.
                      </>
                    )}
                    {m.tahap && <> Tahap pengukuran: {m.tahap}.</>}
                    {m.catatan && <> Catatan: {m.catatan}</>}
                    {m.sumberKode && <> Dihitung di {m.sumberKode}.</>}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </>
      )}
    </div>
  );
}
