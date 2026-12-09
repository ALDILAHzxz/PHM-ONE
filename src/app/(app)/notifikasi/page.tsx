import type { Metadata } from 'next';
import { DaftarNotifikasi } from '@/components/layout/DaftarNotifikasi';
import { PreferensiNotifikasi } from '@/components/layout/PreferensiNotifikasi';
import { PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { can } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { NOTIF_LABEL } from '@/lib/constants';
import { daftarNotifikasi, preferensi } from '@/lib/data/repositories/notifications';
import { WAJIB } from '@/lib/notifications/recipients';
import { bacaHalaman, type SP } from '@/lib/report/query';
import type { Notification } from '@/lib/types';

export const metadata: Metadata = { title: 'Notifikasi' };

export default async function Notifikasi({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const { page, pageSize } = bacaHalaman(sp);
  const h = daftarNotifikasi(user, page, pageSize);
  const jenis = (Object.keys(NOTIF_LABEL) as Notification['type'][]).filter((t) => (t === 'PO_CREATED' ? can(user, 'po.view') : t === 'NEED_VALIDATION' ? can(user, 'validation.view') : true));
  return (
    <>
      <PageHeader title="Notifikasi" desc="Anda hanya menerima kabar yang terkait dengan Anda atau departemen Anda. Alasannya tertulis di setiap item." />
      <div className="grid items-start gap-6 desktop:grid-cols-[minmax(0,45rem)_minmax(16rem,1fr)]">
        <div>
          <div data-daftar className="scroll-mt-20">
            <DaftarNotifikasi items={h.items} />
          </div>
          <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
        </div>
        <PreferensiNotifikasi awal={preferensi(user)} wajib={WAJIB} jenis={jenis} />
      </div>
    </>
  );
}
