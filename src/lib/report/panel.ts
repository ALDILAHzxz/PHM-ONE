/** Penafsir `?panel=` pada Dashboard (NAV-02). Fungsi murni. */
import { STATUS_LABEL, STATUSES } from '../constants';
import { fmtTanggal, ym, ymd } from '../format';
import type { ProblemReport, ReportStatus } from '../types';
import { isOverdue } from './status';

export interface PanelDasar {
  judul: string;
  predikat: (r: ProblemReport) => boolean;
  /** Query setara di Problem Report. */
  query: Record<string, string>;
}

export function tafsirPanel(
  nilai: string,
  hariIni: string,
  nama: { dept: (id: string) => string; kategori: (id: string) => string },
): PanelDasar | null {
  const [jenis, ...sisa] = nilai.split(':');
  const v = sisa.join(':');
  switch (jenis) {
    case 'status': {
      if (v === 'OVERDUE') return { judul: 'OVERDUE', predikat: (r) => isOverdue(r, hariIni), query: { status: 'OVERDUE' } };
      const s = STATUSES.find((x) => x === v) as ReportStatus | undefined;
      return s ? { judul: STATUS_LABEL[s], predikat: (r) => r.status === s, query: { status: s } } : null;
    }
    case 'kpi':
      if (v === 'total') return { judul: 'Total problem', predikat: () => true, query: {} };
      if (v === 'hari-ini') return { judul: 'Hari ini', predikat: (r) => ymd(r.reportedAt) === hariIni, query: { periode: 'hari-ini' } };
      if (v === 'bulan-ini') return { judul: 'Bulan ini', predikat: (r) => ym(r.reportedAt) === hariIni.slice(0, 7), query: { periode: 'bulan-ini' } };
      return null;
    case 'dept':
      return { judul: nama.dept(v), predikat: (r) => r.departmentId === v, query: { dept: v } };
    case 'kategori':
      return { judul: `Kategori ${nama.kategori(v)}`, predikat: (r) => r.categoryId === v, query: { kategori: v } };
    case 'hari':
      return /^\d{4}-\d{2}-\d{2}$/.test(v)
        ? { judul: fmtTanggal(v), predikat: (r) => ymd(r.reportedAt) === v, query: { periode: 'rentang', dari: v, sampai: v } }
        : null;
    default:
      return null;
  }
}
