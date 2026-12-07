import { Radio } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Catatan, PageHeader } from '@/components/ui/Layout';
import { FormLaporan, type AwalForm } from '@/components/reports/FormLaporan';
import { dataForm } from '@/components/reports/data-form';
import { can } from '@/lib/auth/permissions';
import { requireUser, tolak } from '@/lib/auth/session';
import { cariJarwo } from '@/lib/data/repositories/jarwo';
import { hariIni } from '@/lib/data/repositories/reports';
import { sp1, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'New Problem' };

export default async function NewProblem({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('report.create');
  const jarwo = cariJarwo(sp1(await searchParams, 'jarwo'));
  let awal: AwalForm = { section: user.section ?? '' };
  if (jarwo) {
    if (!can(user, 'jarwo.createReport', { jarwo })) tolak();
    if (jarwo.linkedReportId) redirect(`/reports/${jarwo.linkedReportId}`);
    awal = {
      ...awal,
      jarwoId: jarwo.id,
      description: `${jarwo.penyebab} — ${jarwo.customer}, ${jarwo.partName}${jarwo.partNumber ? ` (${jarwo.partNumber})` : ''}.`,
      priority: jarwo.priority,
      dueDate: jarwo.dueDate && jarwo.dueDate >= hariIni() ? jarwo.dueDate : '',
      picDepartmentIds: jarwo.departmentId ? [jarwo.departmentId] : [],
    };
  }
  return (
    <>
      <PageHeader title="New Problem" desc="Catat masalah secepat mungkin. Kolom bertanda (wajib) harus diisi." />
      {jarwo && (
        <div className="mb-4 max-w-form">
          <Catatan icon={Radio}>
            Dibuat dari Laporan Jarwo <strong className="font-mono">{jarwo.sourceNumber}</strong>. Isian awal diambil dari sana, periksa kembali.
          </Catatan>
        </div>
      )}
      <FormLaporan
        key={jarwo?.id ?? 'baru'}
        data={dataForm(user, user.departmentId, can(user, 'report.createOnBehalf') ? user.id : undefined)}
        awal={awal}
        kunciDraf={jarwo ? undefined : `phm:draf:${user.id}`}
      />
    </>
  );
}
