import Link from 'next/link';
import { Heart, Medal, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtDurasi, fmtPersen } from '@/lib/format';
import { BatangTumbuh, ChartShell, DURASI_GRAFIK } from '../ui/ChartShell';

export interface Juara {
  key: string;
  nama: string;
  sub?: string;
  n: number;
  medianJam: number | null;
  apresiasi: number;
  href: string;
}

/** Inisial dua huruf, dipakai sebagai avatar: tidak ada foto pegawai di prototipe. */
function inisial(nama: string): string {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return '–';
  return (kata[0][0] + (kata[1]?.[0] ?? '')).toUpperCase();
}

/** MPR-04: peringkat 1 paling menonjol, 2 dan 3 tetap terbaca berbeda. */
const NADA = [
  { kartu: 'border-primary bg-accent', lencana: 'bg-primary-solid text-primary-foreground' },
  { kartu: 'border-border', lencana: 'bg-muted text-foreground' },
  { kartu: 'border-border', lencana: 'bg-muted text-muted-foreground' },
];

export function Podium({ judul, data, satuan = 'problem' }: { judul: string; data: Juara[]; satuan?: string }) {
  const puncak = Math.max(1, ...data.map((j) => j.n));
  const total = data.reduce((s, j) => s + j.n, 0);
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-formlabel font-semibold">{judul}</h3>
      {data.length === 0 ? (
        <p className="rounded-kontrol bg-muted px-4 py-3 text-meta text-muted-foreground">Belum ada yang mencapai minimal 3 problem tervalidasi bulan ini.</p>
      ) : (
        <ChartShell lama={DURASI_GRAFIK + (data.length - 1) * 80}>
          <ol className="space-y-2">
            {data.map((j, i) => {
              const nada = NADA[Math.min(i, 2)];
              return (
                <li key={j.key}>
                  <Link
                    href={j.href}
                    scroll={false}
                    data-juara={i + 1}
                    className={cn('block rounded-kontrol border px-3 py-2 hover:border-primary hover:bg-accent', nada.kartu)}
                  >
                    <span className="flex min-h-12 items-center gap-3">
                      <span className={cn('relative inline-flex size-10 shrink-0 items-center justify-center rounded-pil text-meta font-bold', nada.lencana)}>
                        {inisial(j.nama)}
                        <span className="absolute -bottom-1 -right-1 inline-flex size-5 items-center justify-center rounded-pil border border-card bg-card text-foreground">
                          {i === 0 ? <Trophy className="size-3.5 text-brand-strong" aria-hidden /> : <Medal className="size-3.5 text-muted-foreground" aria-hidden />}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-semibold">
                          <span className="text-muted-foreground">Juara {i + 1}</span> · {j.nama}
                        </span>
                        <span className="angka-rata block text-meta text-muted-foreground">
                          {j.sub && `${j.sub} · `}
                          {j.n} {satuan} · median {fmtDurasi(j.medianJam)}
                          {total > 0 && ` · ${fmtPersen((j.n / total) * 100)} dari tiga teratas`}
                        </span>
                      </span>
                      {j.apresiasi > 0 && (
                        <span className="angka-rata inline-flex shrink-0 items-center gap-1 text-meta font-semibold text-brand-strong" title="Poin apresiasi">
                          <Heart className="size-4" aria-hidden /> {j.apresiasi}
                          <span className="sr-only"> poin apresiasi</span>
                        </span>
                      )}
                    </span>
                    {/* Batang pembanding: selisih antar juara langsung terlihat, bukan hanya angkanya. */}
                    <span className="mt-2 block h-1.5 overflow-hidden rounded-pil bg-muted" aria-hidden>
                      <BatangTumbuh
                        panjang={(j.n / puncak) * 100}
                        delay={i * 0.08}
                        className={cn('block h-full rounded-pil', i === 0 ? 'bg-primary-solid' : 'bg-border')}
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </ChartShell>
      )}
    </div>
  );
}
