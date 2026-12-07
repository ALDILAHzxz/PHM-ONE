import Link from 'next/link';
import { ArrowRight, Radio } from 'lucide-react';
import { isLintasDepartemen } from '@/lib/auth/permissions';
import { jarwoBelumDitangani } from '@/lib/data/repositories/jarwo';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { fmtAngka, fmtTanggalPendek } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { PriorityBadge } from '../ui/Badge';
import { ButtonLink } from '../ui/Button';
import { Card } from '../ui/Layout';

/**
 * DASH-05. DSH-02: angkanya sendiri bisa ditekan, dan isinya diuraikan per
 * departemen serta tiga yang terbaru — dulu kartu ini hanya satu angka mati.
 */
export function KartuJarwo({ user, dept }: { user: SessionUser; dept: string }) {
  const d = isLintasDepartemen(user) ? dept || null : user.departmentId;
  const arr = jarwoBelumDitangani(d);
  const href = (x: string | null) => `/jarwo?status=belum-ditangani${x ? `&dept=${x}` : ''}`;
  const sebaran = [...arr.reduce((m, j) => m.set(j.departmentId, (m.get(j.departmentId) ?? 0) + 1), new Map<string | null, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  return (
    <Card title="Problem dari Jarwo" desc={d ? `Departemen ${namaDepartemen(d)}` : 'Semua departemen'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={href(d)} className="flex min-h-12 items-center gap-3 rounded-kontrol px-1 hover:bg-accent" data-jarwo-total>
          <Radio className="size-8 text-primary" aria-hidden />
          <span className="angka-rata text-angka font-bold text-primary">{fmtAngka(arr.length)}</span>
          <span className="text-meta text-muted-foreground">terbuka dan belum ditangani</span>
        </Link>
        <ButtonLink href={href(d)} variant="outline-primary" icon={ArrowRight}>
          Buka Laporan Jarwo
        </ButtonLink>
      </div>

      {arr.length > 0 && (
        <>
          {!d && sebaran.length > 1 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {sebaran.map(([id, n]) => (
                <li key={id ?? 'belum'}>
                  <Link
                    href={href(id)}
                    className="angka-rata inline-flex min-h-9 items-center gap-1.5 rounded-pil border border-border px-3 text-meta hover:border-primary hover:bg-accent"
                  >
                    {id ? namaDepartemen(id) : 'Belum dipetakan'}
                    <span className="font-semibold">{fmtAngka(n)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <ul className="mt-3 divide-y divide-border border-t border-border">
            {arr.slice(0, 3).map((j) => (
              <li key={j.id}>
                {/* Laporan Jarwo tidak punya halaman detail: tautannya menyaring daftar ke nomor itu. */}
                <Link href={`/jarwo?status=belum-ditangani&q=${encodeURIComponent(j.sourceNumber)}`} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 py-2 hover:bg-accent">
                  <span className="min-w-0">
                    <span className="block truncate text-meta font-semibold">
                      {j.sourceNumber} · {j.customer}
                    </span>
                    <span className="block truncate text-meta text-muted-foreground">
                      {j.partName} · {j.penyebab}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <PriorityBadge priority={j.priority} />
                    <span className="angka-rata text-meta text-muted-foreground">{fmtTanggalPendek(j.receivedAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
