import type { Metadata } from 'next';
import { FormPo, type AwalPo } from '@/components/po/FormPo';
import { TombolKembali } from '@/components/reports/TombolKembali';
import { PageHeader } from '@/components/ui/Layout';
import { dalamLingkup } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { cariPo, opsiDpr } from '@/lib/data/repositories/po';
import { cariLaporan } from '@/lib/data/repositories/reports';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Buat PO dari email' };

export default async function PoBaru({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('po.manage');
  const sp = await searchParams;
  // ?ubah=<id> melanjutkan draf; ?dpr=<id> dari detail DPR (PO-04).
  const draf = sp1(sp, 'ubah') ? cariPo(user, sp1(sp, 'ubah')) : null;
  const ubah = draf?.status === 'DRAFT' ? draf : null;
  const r = sp1(sp, 'dpr') ? cariLaporan(sp1(sp, 'dpr')) : null;
  const awal: AwalPo = ubah
    ? {
        id: ubah.id, poNumber: ubah.poNumber, createdAt: ubah.createdAt, sourceEmail: ubah.sourceEmail, supplierOrCustomer: ubah.supplierOrCustomer, items: ubah.items,
        dueDate: ubah.dueDate, notes: ubah.notes ?? '', linkedReportIds: ubah.linkedReportIds,
      }
    : { sourceEmail: null, supplierOrCustomer: '', items: [], dueDate: '', notes: '', linkedReportIds: r && dalamLingkup(user, r) ? [r.id] : [] };
  return (
    <>
      <TombolKembali ke={ubah ? `/purchasing/po/${ubah.id}` : r ? `/reports/${r.id}` : '/purchasing/po'} />
      <div className="tanpa-cetak">
        <PageHeader title={ubah ? `Ubah ${ubah.poNumber}` : 'Buat PO dari Email'} desc="Tiga langkah: sumber email, data PO, lalu pratinjau surat." />
      </div>
      <FormPo awal={awal} opsiDpr={opsiDpr(user)} pembuat={user.name} />
    </>
  );
}
