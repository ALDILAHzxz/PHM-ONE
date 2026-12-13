import { CirclePlus, Radio, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { F_PRIORITY, F_STATUS } from '@/components/reports/filter-def';
import { ReportList } from '@/components/reports/ReportList';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { requireUser } from '@/lib/auth/session';
import { cn } from '@/lib/cn';
import { daftarLaporan, ditugaskanKe, hariIni } from '@/lib/data/repositories/reports';
import { STATUS_LABEL, STATUS_TUGAS_AKTIF } from '@/lib/constants';
import { fmtAngka } from '@/lib/format';
import { bacaFilter, bacaHalaman, sp1, susunQuery, URUTAN, type SP } from '@/lib/report/query';
import type { ProblemReport } from '@/lib/types';

export const metadata: Metadata = { title: 'My Problem' };

const TAB = [
  ['dibuat', 'Dibuat Saya'],
  ['ditugaskan', 'Ditugaskan ke Saya'],
  ['atas-nama', 'Dilaporkan atas nama Saya'],
] as const;
const SUMBER = [
  ['MANUAL', 'Problem Report'],
  ['JARWO', 'Laporan Jarwo'],
] as const;

export default async function MyProblem({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('myproblem.view');
  const sp = await searchParams;
  const tab = TAB.find(([k]) => k === sp1(sp, 'tab'))?.[0] ?? 'dibuat';
  const sumber = sp1(sp, 'sumber') === 'JARWO' ? 'JARWO' : 'MANUAL';
  const f = bacaFilter(sp, hariIni());
  const { page, pageSize } = bacaHalaman(sp);

  const milik: Record<(typeof TAB)[number][0], (r: ProblemReport) => boolean> = {
    dibuat: (r) => r.createdById === user.id,
    ditugaskan: ditugaskanKe(user.id),
    'atas-nama': (r) => r.reportedForId === user.id,
  };
  const hitung = (p: (r: ProblemReport) => boolean) => daftarLaporan(user, { ...f, q: '', status: [], overdue: false, priority: [] }, 1, 1, p).total;
  const h = daftarLaporan(user, f, page, pageSize, (r) => milik[tab](r) && r.source === sumber);
  const dari = `/my-problem${susunQuery(sp)}`;
  const adaFilter = Boolean(f.q || f.status.length || f.overdue || f.priority.length);

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title="My Problem"
        desc="Laporan yang terkait langsung dengan Anda."
        actions={
          <ButtonLink href="/reports/new" icon={CirclePlus} className="hidden desktop:inline-flex">
            New Problem
          </ButtonLink>
        }
      />
      <nav aria-label="Tab My Problem" className="tanpa-gulir mb-3 flex gap-1 overflow-x-auto border-b border-border" data-tour="tab-my-problem">
        {TAB.map(([k, l]) => (
          <Link
            key={k}
            href={`/my-problem${susunQuery(sp, { tab: k === 'dibuat' ? null : k, page: null })}`}
            scroll={false}
            aria-current={tab === k ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-12 shrink-0 items-center gap-1.5 whitespace-nowrap border-b-[3px] px-3 text-formlabel font-semibold',
              tab === k ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground',
            )}
          >
            {l} <span className="angka-rata">({fmtAngka(hitung(milik[k]))})</span>
          </Link>
        ))}
      </nav>
      <nav aria-label="Sumber laporan" className="mb-4 inline-flex rounded-kontrol border border-border bg-card p-1">
        {SUMBER.map(([k, l]) => (
          <Link
            key={k}
            href={`/my-problem${susunQuery(sp, { sumber: k === 'MANUAL' ? null : k, page: null })}`}
            scroll={false}
            aria-current={sumber === k ? 'page' : undefined}
            className={cn('inline-flex min-h-11 items-center rounded-kontrol px-3 text-meta font-semibold', sumber === k ? 'bg-accent text-primary' : 'text-muted-foreground')}
          >
            {l} <span className="angka-rata ml-1.5">({fmtAngka(hitung((r) => milik[tab](r) && r.source === k))})</span>
          </Link>
        ))}
      </nav>
      <SearchFilterBar
        placeholder="Cari nomor DPR, deskripsi, atau mesin…"
        filters={[F_STATUS, F_PRIORITY]}
        urut={URUTAN}
        total={h.total}
        satuan="laporan"
        chipGabung={[
          { key: 'status', nilai: STATUS_TUGAS_AKTIF, teks: `Tugas aktif: ${STATUS_TUGAS_AKTIF.map((s) => STATUS_LABEL[s]).join(' + ')}` },
        ]}
      />
      {h.total === 0 ? (
        <EmptyState
          icon={adaFilter ? SearchX : sumber === 'JARWO' ? Radio : CirclePlus}
          title={adaFilter ? 'Tidak ada laporan yang cocok' : 'Belum ada laporan di tab ini'}
          desc={
            adaFilter
              ? 'Ubah kata cari atau hapus sebagian filter.'
              : tab === 'ditugaskan'
                ? 'Anda akan diberi notifikasi bila ditunjuk sebagai PIC.'
                : tab === 'atas-nama'
                  ? 'Laporan yang dicatat Leader atau Kadept atas nama Anda akan tampil di sini.'
                  : 'Laporan yang Anda buat akan tampil di sini.'
          }
          action={
            adaFilter ? (
              <ButtonLink href={`/my-problem${susunQuery(sp, { q: null, status: null, priority: null, page: null })}`} icon={SearchX}>
                Hapus semua filter
              </ButtonLink>
            ) : (
              <ButtonLink href="/reports/new" icon={CirclePlus}>
                New Problem
              </ButtonLink>
            )
          }
        />
      ) : (
        <div>
          <ReportList rows={h.items} dari={dari} label={`Laporan: ${TAB.find(([k]) => k === tab)![1]}`} />
          <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
        </div>
      )}
    </>
  );
}
