import { Archive, ArrowLeft, CircleCheck, CircleDot, Radio, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { AksiJarwo } from '@/components/jarwo/AksiJarwo';
import { F_PRIORITY } from '@/components/reports/filter-def';
import { hrefDetail } from '@/components/reports/ReportList';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { Badge, OverdueBadge, PriorityBadge, StatusBadge } from '@/components/ui/Badge';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar, type FilterDef } from '@/components/ui/SearchFilterBar';
import { can } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { cn } from '@/lib/cn';
import { daftarJarwo, sebaranJarwo, type BarisJarwo } from '@/lib/data/repositories/jarwo';
import { opsiDepartemen } from '@/lib/data/repositories/master';
import { hariIni } from '@/lib/data/repositories/reports';
import { fmtAngka, fmtTanggal, fmtTanggalPendek } from '@/lib/format';
import { bacaFilter, bacaHalaman, sp1, spBanyak, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Laporan Jarwo' };

const F_STATUS_JARWO: FilterDef = {
  key: 'status', label: 'Penanganan', multi: true,
  options: [{ value: 'belum-ditangani', label: 'Belum ditangani' }, { value: 'belum-dipetakan', label: 'Belum dipetakan' }],
};

export default async function Jarwo({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const umum = bacaFilter(sp, hariIni());
  const f = { q: umum.q, dept: sp1(sp, 'dept'), status: spBanyak(sp, 'status'), priority: umum.priority, dari: umum.dari, sampai: umum.sampai, arsip: Boolean(umum.arsip) };
  const { page, pageSize } = bacaHalaman(sp);
  const h = daftarJarwo(user, f, page, pageSize);
  const sebaran = sebaranJarwo(f);
  const dari = `/jarwo${susunQuery(sp)}`;
  const deptBoleh = user.role === 'ADMIN' ? opsiDepartemen() : opsiDepartemen().filter((d) => d.value === user.departmentId);
  const adaFilter = Object.keys(sp).some((k) => !['page', 'size', 'arsip'].includes(k));

  const aksi = (j: BarisJarwo) => (
    <AksiJarwo
      id={j.id}
      nomor={j.sourceNumber}
      petakan={j.departmentId === null && !f.arsip && can(user, 'jarwo.map', { jarwo: j, departmentId: deptBoleh[0]?.value })}
      buat={!j.linkedReportId && !f.arsip && can(user, 'jarwo.createReport', { jarwo: j })}
      departemen={deptBoleh}
    />
  );
  const dpr = (j: BarisJarwo) =>
    j.dpr ? (
      <span className="inline-flex flex-wrap items-center gap-2">
        {j.dpr.boleh ? (
          <Link href={hrefDetail(j.dpr.id, dari)} data-detail prefetch={false} className="inline-flex min-h-11 items-center rounded font-mono text-meta font-semibold text-primary hover:underline desktop:min-h-0">
            {j.dpr.reportNumber}
          </Link>
        ) : (
          <span className="font-mono text-meta">{j.dpr.reportNumber}</span>
        )}
        <StatusBadge status={j.dpr.status} />
      </span>
    ) : (
      <Badge nada="cancelled" icon={CircleDot} kapital={false}>
        Belum ditangani
      </Badge>
    );
  const statusJarwo = (j: BarisJarwo) => (
    <Badge nada={j.jarwoStatus === 'TERBUKA' ? 'open' : 'completed'} icon={j.jarwoStatus === 'TERBUKA' ? CircleDot : CircleCheck}>
      Jarwo: {j.jarwoStatus}
    </Badge>
  );
  const th = 'bg-muted px-3 py-2.5 text-left text-th font-semibold uppercase text-muted-foreground first:rounded-tl-kartu last:rounded-tr-kartu';
  const td = 'border-t border-border px-3 py-3 align-top text-meta';

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title="Laporan Jarwo"
        desc="Laporan masuk dari sumber eksternal (hanya baca). Petakan ke departemen atau jadikan DPR untuk ditangani."
        actions={
          f.arsip ? (
            <ButtonLink href="/jarwo" variant="outline-primary" icon={ArrowLeft}>
              Daftar aktif
            </ButtonLink>
          ) : (
            <ButtonLink href="/jarwo?arsip=1" variant="outline-primary" icon={Archive}>
              Lihat Arsip
            </ButtonLink>
          )
        }
      />
      <SearchFilterBar
        placeholder="Cari nomor, customer, part, penyebab, atau PIC…"
        filters={[F_STATUS_JARWO, F_PRIORITY, { key: 'dept', label: 'Department', panjang: true, options: [...opsiDepartemen(), { value: 'belum', label: 'Belum dipetakan' }] }]}
        periode
        total={h.total}
        satuan="laporan Jarwo"
      />
      {sebaran.length > 0 && (
        <nav aria-label="Sebaran departemen" className="tanpa-gulir mb-4 flex gap-2 overflow-x-auto py-0.5 desktop:flex-wrap">
          {sebaran.map((s) => {
            const on = f.dept === s.id;
            return (
              <Link
                key={s.id}
                href={`/jarwo${susunQuery(sp, { dept: on ? null : s.id, page: null })}`}
                scroll={false}
                aria-current={on ? 'true' : undefined}
                className={cn(
                  'inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-pil border px-3 text-meta font-semibold',
                  on ? 'border-primary bg-accent text-primary' : 'border-border bg-card hover:bg-muted',
                )}
              >
                {s.name} <span className="angka-rata rounded-pil bg-muted px-2 text-foreground">{fmtAngka(s.n)}</span>
              </Link>
            );
          })}
        </nav>
      )}
      {h.total === 0 ? (
        <EmptyState
          icon={adaFilter ? SearchX : Radio}
          title={adaFilter ? 'Tidak ada yang cocok' : 'Belum ada laporan Jarwo'}
          desc={adaFilter ? 'Ubah kata cari atau hapus sebagian filter.' : 'Laporan dari sumber Jarwo akan tampil di sini.'}
          action={
            <ButtonLink href={f.arsip ? '/jarwo?arsip=1' : '/jarwo'} icon={Radio}>
              Lihat semua
            </ButtonLink>
          }
        />
      ) : (
        <div>
          <div data-daftar className="scroll-mt-20">
            <div className="hidden rounded-kartu border border-border bg-card shadow-kartu lebar:block">
              <table className="w-full border-separate border-spacing-0" aria-label="Daftar Laporan Jarwo">
                <thead>
                  <tr>
                    {['Nomor', 'Customer / Part', 'Penyebab', 'Priority', 'PIC / Dept', 'Target', 'Status DPR & Jarwo', 'Aksi'].map((k) => (
                      <th key={k} className={th}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                {/* Baris tabel tidak punya sorotan hover: laporan Jarwo memang tidak bisa dibuka per baris, aksinya ada di kolom Aksi. */}
                <tbody>
                  {h.items.map((j) => (
                    <tr key={j.id} data-jarwo={j.sourceNumber}>
                      <td className={cn(td, 'whitespace-nowrap')}>
                        <span className="font-mono font-semibold">{j.sourceNumber}</span>
                        <span className="angka-rata block text-muted-foreground">{fmtTanggal(j.receivedAt)}</span>
                      </td>
                      <td className={td}>
                        {j.customer}
                        <span className="block text-muted-foreground">
                          {j.partName} {j.partNumber && `(${j.partNumber})`}
                        </span>
                      </td>
                      <td className={td}>{j.penyebab}</td>
                      <td className={td}>
                        <PriorityBadge priority={j.priority} />
                      </td>
                      <td className={td}>
                        {j.picName ?? '–'}
                        <span className="block text-muted-foreground">{j.departmentName ?? 'Belum dipetakan'}</span>
                      </td>
                      <td className={cn(td, 'angka-rata whitespace-nowrap')}>
                        {j.dueDate ? fmtTanggalPendek(j.dueDate) : '–'}
                        {j.overdue && (
                          <span className="mt-1 block">
                            <OverdueBadge />
                          </span>
                        )}
                      </td>
                      <td className={td}>
                        <span className="flex flex-col items-start gap-1.5">
                          {dpr(j)}
                          {statusJarwo(j)}
                        </span>
                      </td>
                      <td className={td}>{aksi(j)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="grid gap-3 desktop:grid-cols-2 lebar:hidden" aria-label="Daftar Laporan Jarwo">
              {h.items.map((j) => (
                <li key={j.id} className="kartu space-y-2" data-jarwo-kartu={j.sourceNumber}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="font-mono text-meta font-semibold">{j.sourceNumber}</span>
                    {statusJarwo(j)}
                  </div>
                  <p className="text-body">{j.penyebab}</p>
                  <p className="text-meta text-muted-foreground">
                    {j.customer} · {j.partName} {j.partNumber && `(${j.partNumber})`}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-meta text-muted-foreground">
                    <PriorityBadge priority={j.priority} />
                    {j.overdue && <OverdueBadge />}
                    <span>
                      {j.departmentName ?? 'Belum dipetakan'}
                      {j.picName && ` · ${j.picName}`} · {fmtTanggal(j.receivedAt)}
                      {j.dueDate && ` · Target ${fmtTanggalPendek(j.dueDate)}`}
                    </span>
                  </div>
                  <div>{dpr(j)}</div>
                  {aksi(j)}
                </li>
              ))}
            </ul>
          </div>
          <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
        </div>
      )}
    </>
  );
}
