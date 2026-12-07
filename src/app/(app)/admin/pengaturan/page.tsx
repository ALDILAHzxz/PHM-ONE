import type { Metadata } from 'next';
import { FormPengaturan } from '@/components/admin/FormPengaturan';
import { ResetDemo } from '@/components/admin/ResetDemo';
import { PageHeader } from '@/components/ui/Layout';
import { requireUser } from '@/lib/auth/session';
import { db } from '@/lib/data/store';

export const metadata: Metadata = { title: 'Pengaturan' };

export default async function Pengaturan() {
  await requireUser('admin.access');
  return (
    <div className="max-w-form">
      <PageHeader title="Pengaturan notifikasi grup (Bheesa)" desc="Simulasi. Nilai disimpan di prototipe ini saja dan tidak ada pesan WhatsApp yang dikirim." />
      <FormPengaturan awal={db().settings} />
      <ResetDemo />
    </div>
  );
}
