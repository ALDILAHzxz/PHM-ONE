import { FileSpreadsheet, ScrollText } from 'lucide-react';
import type { Metadata } from 'next';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { kelasTombol } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { nilaiAudit } from '@/lib/audit-tampil';
import { requireUser } from '@/lib/auth/session';
import { daftarAudit, jenisAudit } from '@/lib/data/repositories/audit';
import { semuaUser } from '@/lib/data/repositories/master';
import { hariIni } from '@/lib/data/repositories/reports';
import { fmtJam, fmtTanggal } from '@/lib/format';
import { bacaHalaman, bacaPeriode, sp1, spBanyak, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Audit log' };

export default async function Audit({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser('admin.access');
  const sp = await searchParams;
  const { page, pageSize } = bacaHalaman(sp);
  const { dari, sampai } = bacaPeriode(sp, hariIni());
  const h = daftarAudit({ q: sp1(sp, 'q'), aksi: spBanyak(sp, 'aksi'), pelaku: sp1(sp, 'pelaku'), dari, sampai }, page, pageSize);
  const th = 'bg-muted px-3 py-2.5 text-left text-th font-semibold uppercase text-muted-foreground';
  const td = 'border-t border-border px-3 py-2.5 align-top text-meta';
  return (
    <>
      <PageHeader
        title="Audit log"
        desc="Siapa mengubah apa dan kapan. Catatan ini tidak bisa diubah."
        actions={
          <a href={`/api/export/audit${susunQuery(sp, { page: null, size: null })}`} download className={kelasTombol('secondary')}>
            <FileSpreadsheet className="size-[18px]" aria-hidden />
            Export Excel
          </a>
        }
      />
      <SearchFilterBar
        placeholder="Cari pelaku, entitas, atau nama…"
        filters={[
          { key: 'aksi', label: 'Aksi', multi: true, panjang: true, options: jenisAudit().map((a) => ({ value: a, label: a.replaceAll('_', ' ') })) },
          { key: 'pelaku', label: 'Pelaku', panjang: true, options: semuaUser().map((u) => ({ value: u.id, label: u.name })) },
        ]}
        periode
        total={h.total}
        satuan="catatan"
      />
      {h.total === 0 ? (
        <EmptyState icon={ScrollText} title="Belum ada catatan" desc="Ubah filter atau periode." />
      ) : (
        <div>
          <div data-daftar className="scroll-mt-20">
            <div className="hidden overflow-hidden rounded-kartu border border-border bg-card shadow-kartu desktop:block">
              <table className="w-full table-fixed border-separate border-spacing-0" aria-label="Audit log">
                <thead>
                  <tr>
                    {[['Waktu', 'w-[12%]'], ['Pelaku', 'w-[16%]'], ['Aksi', 'w-[15%]'], ['Entitas', 'w-[17%]'], ['Nilai lama → baru', 'w-[40%]']].map(([k, w]) => (
                      <th key={k} className={`${th} ${w}`}>
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {h.items.map((a) => (
                    <tr key={a.id} data-audit={a.action}>
                      <td className={`${td} angka-rata`}>
                        {fmtTanggal(a.createdAt)}
                        <span className="block text-muted-foreground">{fmtJam(a.createdAt)}</span>
                      </td>
                      <td className={td}>{a.actorName}</td>
                      <td className={`${td} break-words font-semibold`}>{a.action.replaceAll('_', ' ')}</td>
                      <td className={td}>
                        {a.entity}
                        <span className="block break-words text-muted-foreground">{a.entityName ?? a.entityId}</span>
                      </td>
                      <td className={`${td} break-words`}>
                        <Perubahan lama={a.oldValue} baru={a.newValue} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ul className="space-y-3 desktop:hidden">
              {h.items.map((a) => (
                <li key={a.id} className="kartu space-y-1">
                  <p className="text-body font-semibold">{a.action.replaceAll('_', ' ')}</p>
                  <p className="text-meta text-muted-foreground">
                    {a.actorName} · {fmtTanggal(a.createdAt)}, {fmtJam(a.createdAt)}
                  </p>
                  <p className="break-words text-meta">
                    {a.entity} · {a.entityName ?? a.entityId}
                  </p>
                  <p className="break-words text-meta">
                    <Perubahan lama={a.oldValue} baru={a.newValue} />
                  </p>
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

function Perubahan({ lama, baru }: { lama: unknown; baru: unknown }) {
  const a = nilaiAudit(lama);
  const b = nilaiAudit(baru);
  if (!a && !b) return <span className="text-muted-foreground">–</span>;
  return (
    <>
      {a && <span className="text-muted-foreground">{a} → </span>}
      {b || '(dihapus)'}
    </>
  );
}
