import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormLaporan } from '@/components/reports/FormLaporan';
import { dataForm } from '@/components/reports/data-form';
import { TombolKembali } from '@/components/reports/TombolKembali';
import { PageHeader } from '@/components/ui/Layout';
import { pathAman } from '@/lib/auth/routes';
import { requireUser } from '@/lib/auth/session';
import { cariLaporan, mediaLaporan } from '@/lib/data/repositories/reports';
import { pastikanDb } from '@/lib/data/store';
import { hm, ymd } from '@/lib/format';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Ubah laporan' };

export default async function UbahLaporan({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  await pastikanDb();
  const r = cariLaporan((await params).id);
  if (!r) {
    await requireUser();
    notFound();
  }
  const user = await requireUser('report.edit', { report: r });
  const dari = pathAman(sp1(await searchParams, 'from'), '/reports');
  const detail = `/reports/${r.id}?from=${encodeURIComponent(dari)}`;
  return (
    <>
      <TombolKembali ke={detail} />
      <PageHeader title={`Ubah ${r.reportNumber}`} desc="Laporan hanya bisa diubah selama berstatus OPEN. Setiap perubahan tercatat di riwayat." />
      <FormLaporan
        mode="ubah"
        kembali={detail}
        fotoBeforeTersimpan={mediaLaporan(r.id).filter((m) => m.kind === 'FOTO_BEFORE').length}
        data={dataForm(user, r.departmentId)}
        awal={{
          id: r.id, versi: r.version ?? 0, tanggal: ymd(r.reportedAt), jam: hm(r.reportedAt), section: r.section ?? '', locationId: r.locationId, machineId: r.machineId,
          categoryId: r.categoryId ?? '', categoryNote: r.categoryNote ?? '', dampak: r.dampak, description: r.description, priority: r.priority, jenis: r.jenis,
          dueDate: r.dueDate ?? '', picDepartmentIds: r.picDepartmentIds, picUserIds: r.picUserIds, temporaryAction: r.temporaryAction ?? '',
          shift: r.shift ?? '', partNumber: r.partNumber ?? '', customerImpact: r.customerImpact ?? '',
          ngQty: r.ngQty ?? '', downtimeMin: r.downtimeMin ?? '', lineStopped: r.lineStopped ?? false,
        }}
      />
    </>
  );
}
