import { SearchX, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { KartuValidasi } from '@/components/validasi/KartuValidasi';
import { requireUser } from '@/lib/auth/session';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { antreanValidasi } from '@/lib/data/repositories/reports';
import { bacaHalaman, sp1, susunQuery, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Validasi' };

export default async function Validasi({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser('validation.view');
  const sp = await searchParams;
  const q = sp1(sp, 'q');
  const { page, pageSize } = bacaHalaman(sp);
  const h = antreanValidasi(user, q, page, pageSize);
  const pimpinan = user.role === 'PIMPINAN';
  const dari = `/validasi${susunQuery(sp)}`;
  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title={pimpinan ? 'Validasi Eskalasi' : 'Validasi'}
        desc={
          pimpinan
            ? 'Laporan tanpa validator yang sah, atau menunggu validasi lebih dari 3 hari kerja.'
            : `Penyelesaian yang menunggu validasi Anda sebagai Kepala Departemen ${namaDepartemen(user.departmentId)}. Laporan yang Anda buat atau tangani sendiri masuk antrean Pimpinan.`
        }
      />
      <SearchFilterBar placeholder="Cari nomor DPR atau deskripsi…" total={h.total} satuan="laporan menunggu" />
      {h.total === 0 ? (
        <div data-tour="validasi-konten">
          <EmptyState
            icon={q ? SearchX : ShieldCheck}
            title={q ? 'Tidak ada yang cocok' : 'Tidak ada yang menunggu validasi'}
            desc={q ? 'Ubah kata cari.' : 'Antrean Anda kosong. Anda akan diberi notifikasi bila ada pengajuan baru.'}
            action={
              <ButtonLink href={q ? '/validasi' : '/reports'} icon={ShieldCheck}>
                {q ? 'Lihat semua antrean' : 'Buka Problem Report'}
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <div>
          <ul data-daftar className="scroll-mt-20 space-y-4" aria-label="Antrean validasi" data-tour="antrean">
            {h.items.map((r) => (
              <li key={r.id}>
                <KartuValidasi r={r} dari={dari} />
              </li>
            ))}
          </ul>
          <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
        </div>
      )}
    </>
  );
}
