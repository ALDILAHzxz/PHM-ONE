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
import { antreanValidasi, eskalasiKadept } from '@/lib/data/repositories/reports';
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
  const eskalasi = eskalasiKadept(user).filter((r) => !q || `${r.reportNumber} ${r.description}`.toLowerCase().includes(q.toLowerCase()));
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

      {eskalasi.length > 0 && (
        <section aria-labelledby="judul-eskalasi" className="mt-8">
          <h2 id="judul-eskalasi" className="text-h2 font-semibold">
            Dieskalasi ke Pimpinan ({eskalasi.length})
          </h2>
          <p className="mb-3 mt-1 text-body text-muted-foreground">Laporan departemen PIC Anda yang tidak bisa Anda validasi sendiri. Pimpinan yang memvalidasinya.</p>
          <ul className="space-y-4" aria-label="Dieskalasi ke Pimpinan">
            {eskalasi.map((r) => (
              <li key={r.id}>
                <KartuValidasi
                  r={r}
                  dari={dari}
                  alasanTidakBisa={`Tidak bisa Anda validasi karena Anda ${r.peran} laporan ini. Sudah dieskalasi ke Pimpinan.`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
