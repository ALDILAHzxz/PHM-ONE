import { FileSpreadsheet, FileText, MailPlus, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { PoBadge } from '@/components/ui/Badge';
import { ButtonLink, kelasTombol } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { can } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { PO_STATUS_LABEL } from '@/lib/constants';
import { daftarPo, type BarisPo } from '@/lib/data/repositories/po';
import { hariIni } from '@/lib/data/repositories/reports';
import { fmtAngka, fmtTanggal } from '@/lib/format';
import { bacaHalaman, bacaPeriode, sp1, spBanyak, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Purchase Order' };

const ringkas = (p: BarisPo) => `${p.items[0].name}${p.items.length > 1 ? ` +${p.items.length - 1}` : ''}`;

export default async function DaftarPo({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('po.view');
  const sp = await searchParams;
  const { page, pageSize } = bacaHalaman(sp);
  const { dari: d1, sampai } = bacaPeriode(sp, hariIni());
  const h = daftarPo(user, { q: sp1(sp, 'q'), status: spBanyak(sp, 'status'), dari: d1, sampai }, page, pageSize);
  const dari = `/purchasing/po${susunQuery(sp)}`;
  const href = (id: string) => `/purchasing/po/${id}?from=${encodeURIComponent(dari)}`;
  const buat = can(user, 'po.manage');
  const th = 'bg-muted px-3 py-2.5 text-left text-th font-semibold uppercase text-muted-foreground first:rounded-tl-kartu last:rounded-tr-kartu';
  const td = 'border-t border-border px-3 py-3 align-top text-meta group-hover:bg-accent';
  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title="Purchase Order"
        desc="Pesanan ke mitra, dibuat dari email."
        actions={
          <>
            {/* EXP-01: unduhan memakai filter yang sedang aktif, bukan seluruh data. */}
            {h.total > 0 && (
              <a href={`/api/export/po${susunQuery(sp, { page: null, size: null })}`} download className={kelasTombol('secondary')}>
                <FileSpreadsheet className="size-[18px]" aria-hidden />
                Export Excel
              </a>
            )}
            {buat && (
              <ButtonLink href="/purchasing/po/new" icon={MailPlus}>
                Buat PO dari Email
              </ButtonLink>
            )}
          </>
        }
      />
      <SearchFilterBar
        placeholder="Cari nomor PO, mitra, atau item…"
        filters={[{ key: 'status', label: 'Status', multi: true, options: Object.entries(PO_STATUS_LABEL).map(([value, label]) => ({ value, label })) }]}
        periode
        total={h.total}
        satuan="PO"
      />
      {h.total === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Tidak ada PO"
          desc="Ubah kata cari atau filter, atau buat PO baru."
          action={
            buat ? (
              <ButtonLink href="/purchasing/po/new" icon={MailPlus}>
                Buat PO dari Email
              </ButtonLink>
            ) : (
              <ButtonLink href="/purchasing/po" icon={FileText}>
                Lihat semua
              </ButtonLink>
            )
          }
        />
      ) : (
        <div>
          <div data-daftar className="scroll-mt-20">
            <div className="hidden rounded-kartu border border-border bg-card shadow-kartu lebar:block">
              <table className="w-full border-separate border-spacing-0" aria-label="Daftar Purchase Order">
                <thead>
                  <tr>
                    {['Nomor', 'Mitra', 'Item', 'Total qty', 'Tenggat', 'DPR terkait', 'Status'].map((k) => (
                      <th key={k} className={th}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {h.items.map((p) => (
                    <tr key={p.id} data-po={p.poNumber} className="group relative h-14">
                      <td className={td}>
                        <Link href={href(p.id)} data-detail prefetch={false} className="whitespace-nowrap font-mono font-semibold text-primary after:absolute after:inset-0 hover:underline">
                          {p.poNumber}
                        </Link>
                      </td>
                      <td className={td}>{p.supplierOrCustomer}</td>
                      <td className={td}>{ringkas(p)}</td>
                      <td className={`${td} angka-rata`}>{fmtAngka(p.totalQty)}</td>
                      <td className={`${td} angka-rata whitespace-nowrap`}>{fmtTanggal(p.dueDate)}</td>
                      <td className={`${td} font-mono`}>{p.dpr.map((d) => d.reportNumber).join(', ') || '–'}</td>
                      <td className={td}>
                        <PoBadge status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="grid gap-3 desktop:grid-cols-2 lebar:hidden" aria-label="Daftar Purchase Order">
              {h.items.map((p) => (
                <li key={p.id}>
                  <Link href={href(p.id)} data-detail prefetch={false} className="kartu block h-full space-y-1.5 hover:border-primary">
                    <span className="flex flex-wrap items-start justify-between gap-2">
                      <span className="font-mono text-meta font-semibold text-primary">{p.poNumber}</span>
                      <PoBadge status={p.status} />
                    </span>
                    <span className="block text-body font-semibold">{p.supplierOrCustomer}</span>
                    <span className="angka-rata block text-meta text-muted-foreground">
                      {ringkas(p)} · qty {fmtAngka(p.totalQty)} · tenggat {fmtTanggal(p.dueDate)}
                    </span>
                    {p.dpr.length > 0 && <span className="block font-mono text-meta">{p.dpr.map((d) => d.reportNumber).join(', ')}</span>}
                  </Link>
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
