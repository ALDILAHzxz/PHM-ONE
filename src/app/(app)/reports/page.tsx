import { Archive, ArrowLeft, CirclePlus, FileSpreadsheet, SearchX } from 'lucide-react';
import type { Metadata } from 'next';
import { ButtonLink, kelasTombol } from '@/components/ui/Button';
import { EmptyState, PageHeader } from '@/components/ui/Layout';
import { Pagination } from '@/components/ui/Pagination';
import { SearchFilterBar } from '@/components/ui/SearchFilterBar';
import { F_JENIS, F_PRIORITY, F_STATUS, fKategori, filterDept, fPic } from '@/components/reports/filter-def';
import { ReportList } from '@/components/reports/ReportList';
import { SimpanPosisi } from '@/components/reports/SimpanPosisi';
import { can, isLintasDepartemen } from '@/lib/auth/permissions';
import { requireUser } from '@/lib/auth/session';
import { namaDepartemen } from '@/lib/data/repositories/master';
import { daftarLaporan, hariIni } from '@/lib/data/repositories/reports';
import { bacaFilter, bacaHalaman, susunQuery, URUTAN, type SP } from '@/lib/report/query';

export const metadata: Metadata = { title: 'Problem Report' };

export default async function ProblemList({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const f = bacaFilter(sp, hariIni());
  const { page, pageSize } = bacaHalaman(sp);
  // ALR-01: daftar ini memakai ruang lingkup BACA, jadi Karyawan ikut melihat
  // laporan departemennya. Hak mengubah tetap diperiksa per laporan.
  const h = daftarLaporan(user, f, page, pageSize, undefined, 'baca');
  const lingkup = isLintasDepartemen(user) ? 'Semua Departemen' : `Departemen ${namaDepartemen(user.departmentId)}`;
  const { filters, terkunci } = filterDept(user);
  const dari = `/reports${susunQuery(sp)}`;
  const adaFilter = Object.keys(sp).some((k) => !['page', 'size', 'urut', 'arsip', 'archived'].includes(k));

  return (
    <>
      <SimpanPosisi />
      <PageHeader
        title={`Problem Report · ${lingkup}`}
        desc={
          f.arsip
            ? 'Arsip laporan yang sudah ditutup.'
            : user.role === 'KARYAWAN'
              ? 'Semua laporan departemen Anda. Anda bisa membacanya; mengubah tetap hak pelapor dan PIC.'
              : 'Daftar masalah harian dalam ruang lingkup Anda.'
        }
        actions={
          <>
            {f.arsip ? (
              <ButtonLink href="/reports" variant="outline-primary" icon={ArrowLeft}>
                Daftar aktif
              </ButtonLink>
            ) : (
              <ButtonLink href="/reports?arsip=1" variant="outline-primary" icon={Archive}>
                Lihat Arsip
              </ButtonLink>
            )}
            {can(user, 'report.create') && !f.arsip && (
              <ButtonLink href="/reports/new" icon={CirclePlus} className="hidden desktop:inline-flex">
                New Problem
              </ButtonLink>
            )}
          </>
        }
      />
      <SearchFilterBar
        placeholder="Cari nomor DPR, deskripsi, mesin, atau nama PIC…"
        filters={[...filters, F_STATUS, F_PRIORITY, F_JENIS, fKategori(), fPic()]}
        terkunci={terkunci}
        periode
        urut={URUTAN}
        total={h.total}
        satuan="laporan"
      />
      {h.total === 0 ? (
        <EmptyState
          icon={SearchX}
          title={f.arsip ? 'Arsip masih kosong' : adaFilter ? 'Tidak ada laporan yang cocok' : 'Belum ada problem report'}
          desc={adaFilter ? 'Ubah kata cari atau hapus sebagian filter.' : 'Laporan akan tampil di sini setelah dibuat.'}
          action={
            adaFilter ? (
              <ButtonLink href={f.arsip ? '/reports?arsip=1' : '/reports'} icon={SearchX}>
                Hapus semua filter
              </ButtonLink>
            ) : can(user, 'report.create') ? (
              <ButtonLink href="/reports/new" icon={CirclePlus}>
                New Problem
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <div>
          {can(user, 'report.export') && (
            <div className="mb-3 flex justify-end">
              <a href={`/api/export/reports${susunQuery(sp, { page: null, size: null, asal: 'reports' })}`} download className={kelasTombol('secondary', 'sm')}>
                <FileSpreadsheet className="size-[18px]" aria-hidden />
                Export Excel
              </a>
            </div>
          )}
          <ReportList rows={h.items} dari={dari} />
          <Pagination total={h.total} page={h.page} pageSize={h.pageSize} />
        </div>
      )}
    </>
  );
}
