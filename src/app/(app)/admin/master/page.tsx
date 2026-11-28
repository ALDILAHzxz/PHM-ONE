import type { Metadata } from 'next';
import Link from 'next/link';
import { TabelMaster } from '@/components/admin/TabelMaster';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { MASTER_LABEL, TIPE_MASTER } from '@/lib/admin/validation';
import { requireUser } from '@/lib/auth/session';
import { cn } from '@/lib/cn';
import { daftarMaster } from '@/lib/data/repositories/admin';
import { opsiDepartemen, opsiLokasi } from '@/lib/data/repositories/master';
import { bacaHalaman, sp1, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Master data' };

export default async function Master({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser('admin.access');
  const sp = await searchParams;
  const tipe = TIPE_MASTER.find((t) => t === sp1(sp, 'tab')) ?? 'department';
  const { page, pageSize } = bacaHalaman(sp);
  const h = daftarMaster(tipe, sp1(sp, 'q'), page, pageSize);
  return (
    <>
      <PageHeader title="Master data" desc="Data induk yang dipakai form laporan. Yang sudah dipakai tidak bisa dihapus, nonaktifkan saja." />
      <nav aria-label="Jenis master data" data-tour="admin-master" className="tanpa-gulir mb-4 flex gap-2 overflow-x-auto py-0.5">
        {TIPE_MASTER.map((t) => (
          <Link
            key={t}
            href={`/admin/master${susunQuery(sp, { tab: t === 'department' ? null : t, page: null, q: null })}`}
            aria-current={t === tipe ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-pil border px-4 text-meta font-semibold',
              t === tipe ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
            )}
          >
            {MASTER_LABEL[t]}
          </Link>
        ))}
      </nav>
      <SearchFilterBar key={tipe} placeholder={`Cari ${MASTER_LABEL[tipe].toLowerCase()}…`} total={h.total} satuan="data" />
      <TabelMaster
        key={`t-${tipe}`}
        tipe={tipe}
        rows={h.items}
        opsiInduk={tipe === 'section' || tipe === 'location' ? opsiDepartemen() : tipe === 'machine' ? opsiLokasi() : null}
      />
      {h.total === 0 && <EmptyState title="Belum ada data" desc="Tambahkan data baru, atau ubah kata cari." />}
      <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
    </>
  );
}
