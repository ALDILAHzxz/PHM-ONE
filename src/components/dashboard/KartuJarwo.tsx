import { ArrowRight, Radio } from 'lucide-react';
import { isLintasDepartemen } from '@/lib/auth/permissions';
import { jarwoTerbuka } from '@/lib/data/repositories/jarwo';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { fmtAngka } from '@/lib/format';
import type { SessionUser } from '@/lib/types';
import { ButtonLink } from '../ui/Button';
import { Card } from '../ui/Layout';

/** DASH-05 */
export function KartuJarwo({ user, dept }: { user: SessionUser; dept: string }) {
  const d = isLintasDepartemen(user) ? dept || null : user.departmentId;
  const n = jarwoTerbuka(d);
  return (
    <Card title="Problem dari Jarwo" desc={d ? `Departemen ${namaDepartemen(d)}` : 'Semua departemen'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-3">
          <Radio className="size-8 text-primary" aria-hidden />
          <span className="angka-rata text-angka font-bold">{fmtAngka(n)}</span>
          <span className="text-meta text-muted-foreground">terbuka dan belum ditangani</span>
        </p>
        <ButtonLink href={`/jarwo?status=belum-ditangani${d ? `&dept=${d}` : ''}`} variant="outline-primary" icon={ArrowRight}>
          Buka Laporan Jarwo
        </ButtonLink>
      </div>
    </Card>
  );
}
