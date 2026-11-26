import Link from 'next/link';
import { Heart, Medal, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fmtDurasi } from '@/lib/format';

export interface Juara {
  key: string;
  nama: string;
  sub?: string;
  n: number;
  medianJam: number | null;
  apresiasi: number;
  href: string;
}

export function Podium({ judul, data }: { judul: string; data: Juara[] }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-2 text-formlabel font-semibold">{judul}</h3>
      {data.length === 0 ? (
        <p className="rounded-kontrol bg-muted px-4 py-3 text-meta text-muted-foreground">Belum ada yang mencapai minimal 3 problem tervalidasi bulan ini.</p>
      ) : (
        <ol className="space-y-2">
          {data.map((j, i) => (
            <li key={j.key}>
              <Link
                href={j.href}
                scroll={false}
                className={cn(
                  'flex min-h-14 items-center gap-3 rounded-kontrol border border-border px-3 py-2 hover:border-primary hover:bg-accent',
                  i === 0 && 'border-primary bg-accent',
                )}
              >
                <span
                  className={cn(
                    'inline-flex size-10 shrink-0 items-center justify-center rounded-pil',
                    i === 0 ? 'bg-primary-solid text-primary-foreground' : 'bg-muted text-foreground',
                  )}
                >
                  {i === 0 ? <Trophy className="size-5" aria-hidden /> : <Medal className="size-5" aria-hidden />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body font-semibold">
                    <span className="text-muted-foreground">Juara {i + 1}</span> · {j.nama}
                  </span>
                  <span className="block text-meta text-muted-foreground">
                    {j.sub && `${j.sub} · `}
                    {j.n} problem · median {fmtDurasi(j.medianJam)}
                  </span>
                </span>
                {j.apresiasi > 0 && (
                  <span className="angka-rata inline-flex shrink-0 items-center gap-1 text-meta font-semibold text-brand-strong" title="Poin apresiasi">
                    <Heart className="size-4" aria-hidden /> {j.apresiasi}
                    <span className="sr-only"> poin apresiasi</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
