import { ListFilter } from 'lucide-react';
import { ButtonLink } from '../ui/Button';
import { EmptyState } from '../ui/Layout';
import { Pagination } from '../ui/Pagination';
import { daftarLaporan, hariIni } from '@/lib/data/repositories/reports';
import { fmtAngka } from '@/lib/format';
import { bacaHalaman, susunQuery, type FilterLaporan, type SP } from '@/lib/report/query';
import type { ProblemReport, SessionUser } from '@/lib/types';
import { KartuList } from './ReportList';
import { PanelSamping } from './PanelSamping';

export interface DefPanel {
  judul: string;
  predikat: (r: ProblemReport) => boolean;
  /** Tautan ke Problem Report dengan filter setara, bila ada. */
  hrefDaftar?: string;
  catatan?: string;
}

/** Isi panel dirender server; daftar mengikuti ruang lingkup pengguna. */
export function PanelLaporan({ user, def, filter, sp, path }: { user: SessionUser; def: DefPanel; filter: Partial<FilterLaporan>; sp: SP; path: string }) {
  const { page } = bacaHalaman(sp, 'pp');
  const dasar: FilterLaporan = {
    q: '', dept: '', status: [], overdue: false, priority: [], kategori: [], jenis: '', pic: '', dari: null, sampai: null, arsip: false, urut: 'terbaru',
    ...filter,
  };
  const h = daftarLaporan(user, dasar, page, 10, def.predikat);
  const dari = path + susunQuery(sp);
  return (
    <PanelSamping judul={`${def.judul} (${fmtAngka(h.total)})`}>
      <div className="space-y-3" data-testid="panel-laporan" data-hari={hariIni()}>
        {def.catatan && <p className="text-meta text-muted-foreground">{def.catatan}</p>}
        {def.hrefDaftar && h.total > 0 && (
          <ButtonLink href={def.hrefDaftar} variant="secondary" size="sm" icon={ListFilter}>
            Buka di Problem Report
          </ButtonLink>
        )}
        {h.total === 0 ? (
          <EmptyState title="Tidak ada laporan" desc="Belum ada laporan pada klasifikasi ini dalam ruang lingkup Anda." />
        ) : (
          <KartuList rows={h.items} dari={dari} label={def.judul} />
        )}
        <Pagination total={h.total} page={h.page} pageSize={h.pageSize} kunci="pp" tanpaUkuran />
      </div>
    </PanelSamping>
  );
}
