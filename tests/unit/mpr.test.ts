import { describe, expect, it } from 'vitest';
import {
  diselesaikanSendiri, kpi, kpiDuaBulan, median, palingResponsif, penyelesai, peringkatDept, selesaiBulan, tanggap, terbaikDept, terbaikUser,
  tertutupSendiri, tervalidasi, type SumberMpr,
} from '@/lib/mpr';
import { buatLaporan } from '@/lib/data/seed/reports';
import type { ProblemReport, ReportHistory } from '@/lib/types';
import { laporan, NOW, SEMUA } from './bantu';

let n = 0;
const done = (lain: Partial<ProblemReport> = {}) =>
  laporan({
    id: `r${++n}`, status: 'COMPLETED', submittedForValidationById: 'kry-eng', verifiedById: 'kdp-eng', verificationResult: 'VALID',
    createdAt: '2026-11-10T00:00:00.000Z', reportedAt: '2026-11-10T00:00:00.000Z', verifiedAt: '2026-11-12T00:00:00.000Z', ...lain,
  });
const h = (reportId: string, createdAt: string, actorId = 'kry-eng'): ReportHistory => ({
  id: `h${reportId}`, reportId, actorId, actorName: actorId, actorRole: 'KARYAWAN', action: 'STATUS_CHANGED', fromStatus: 'OPEN', toStatus: 'ON_PROGRESS', createdAt,
});
const sumber = (reports: ProblemReport[], lain: Partial<SumberMpr> = {}): SumberMpr => ({
  reports, history: (id) => (id.startsWith('r') ? [h(id, '2026-11-10T05:00:00.000Z')] : []), apresiasi: () => 0, deptUser: (id) => SEMUA.find((u) => u.id === id)?.departmentId ?? null, ...lain,
});

describe('median', () => {
  it('kosong, ganjil, genap', () => {
    expect(median([])).toBeNull();
    expect(median([5, 1, 3])).toBe(3);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('§5.4 hanya penyelesaian tervalidasi orang lain', () => {
  it('divalidasi Kadept lain dihitung', () => expect(tervalidasi(done())).toBe(true));
  it('tanpa validator tidak dihitung', () => expect(tervalidasi(done({ verifiedById: undefined }))).toBe(false));
  it('validator = pembuat / pengaju / PIC tidak dihitung', () => {
    expect(tervalidasi(done({ verifiedById: 'kry-prod' }))).toBe(false);
    expect(tervalidasi(done({ verifiedById: 'kry-eng' }))).toBe(false);
    expect(tervalidasi(done({ picUserIds: ['kdp-eng'] }))).toBe(false);
  });
  it('peringkat mengabaikan yang ditutup sendiri', () => {
    const arr = [done(), done(), done(), done({ submittedForValidationById: 'ldr-eng', verifiedById: 'ldr-eng' })];
    expect(penyelesai(sumber(arr), '2026-11').map((x) => [x.userId, x.n])).toEqual([['kry-eng', 3]]);
    expect(tertutupSendiri(arr)).toHaveLength(1);
  });
  it('PENDING_VALIDATION tidak menaikkan peringkat', () => {
    const arr = [1, 2, 3].map(() => done({ status: 'PENDING_VALIDATION', verifiedById: undefined, verifiedAt: undefined }));
    expect(penyelesai(sumber(arr), '2026-11')).toEqual([]);
  });
});

describe('The Best Performance', () => {
  it('minimal 3 problem', () => {
    expect(terbaikUser(sumber([done(), done()]), '2026-11')).toEqual([]);
    expect(terbaikUser(sumber([done(), done(), done()]), '2026-11')).toHaveLength(1);
  });
  it('urut jumlah, lalu median tercepat, lalu apresiasi; maksimal 3', () => {
    const oleh = (id: string, jml: number, verifiedAt: string) => Array.from({ length: jml }, () => done({ submittedForValidationById: id, picUserIds: [], verifiedAt }));
    const arr = [
      ...oleh('kry-eng', 3, '2026-11-13T00:00:00.000Z'), ...oleh('ldr-eng', 3, '2026-11-11T00:00:00.000Z'), ...oleh('kry-prod', 4, '2026-11-20T00:00:00.000Z'),
      ...oleh('kry-eng2', 3, '2026-11-14T00:00:00.000Z'),
    ].map((r) => ({ ...r, createdById: 'kry-qc' }));
    expect(terbaikUser(sumber(arr), '2026-11').map((x) => x.userId)).toEqual(['kry-prod', 'ldr-eng', 'kry-eng']);
    expect(terbaikDept(sumber(arr), '2026-11').map((x) => [x.departmentId, x.n])).toEqual([['engineering', 9], ['produksi', 4]]);
  });
  it('dihitung pada bulan validasi (WIB)', () => {
    const r = done({ verifiedAt: '2026-10-31T17:30:00.000Z' }); // 1 Nov 00.30 WIB
    expect(selesaiBulan([r], '2026-11')).toHaveLength(1);
    expect(selesaiBulan([r], '2026-10')).toHaveLength(0);
  });
});

describe('KPI', () => {
  const arr = [done(), done({ verifiedAt: '2026-11-14T00:00:00.000Z' }), laporan({ id: 'o1' }), laporan({ id: 'c1', status: 'CANCELLED' }), laporan({ id: 'l1', reportedAt: '2026-10-05T00:00:00.000Z' })];
  it('bulan ini', () =>
    expect(kpi(sumber(arr), '2026-11')).toEqual({ masuk: 4, selesai: 2, terbuka: 1, medianTanggap: 5, medianSelesai: 72, medianValidasi: null, tertutupSendiri: 0 }));
  it('pembanding bulan lalu', () => expect(kpiDuaBulan(sumber(arr), '2026-11').lalu.masuk).toBe(1));
  it('waktu tanggap', () => {
    expect(tanggap(done({ id: 'x' }), [h('x', '2026-11-10T02:30:00.000Z')])).toEqual({ jam: 2.5, oleh: 'kry-eng' });
    expect(tanggap(done({ id: 'x' }), [])).toBeNull();
  });
});

describe('MPR-05 · periode dipotong pada tanggal yang sama', () => {
  const arr = [
    laporan({ id: 'n1', reportedAt: '2026-11-03T00:00:00.000Z' }),
    laporan({ id: 'n2', reportedAt: '2026-11-20T00:00:00.000Z' }),
    laporan({ id: 'd1', reportedAt: '2026-12-02T00:00:00.000Z' }),
  ];
  it('bulan berjalan dibandingkan dengan tanggal yang sama bulan lalu', () => {
    const { kini, lalu } = kpiDuaBulan(sumber(arr), '2026-12', 7);
    expect([kini.masuk, lalu.masuk]).toEqual([1, 1]);
  });
  it('tanpa pemotongan, bulan lalu yang penuh terlihat jauh lebih besar', () => {
    const { kini, lalu } = kpiDuaBulan(sumber(arr), '2026-12');
    expect([kini.masuk, lalu.masuk]).toEqual([1, 2]);
  });
  it('selesai juga ikut dipotong', () => {
    const r = done({ verifiedAt: '2026-11-20T00:00:00.000Z' });
    expect(selesaiBulan([r], '2026-11', 7)).toHaveLength(0);
    expect(selesaiBulan([r], '2026-11', 25)).toHaveLength(1);
  });
});

describe('ALR-05 · median tunggu validasi', () => {
  it('dihitung dari pengajuan selesai sampai divalidasi', () => {
    const arr = [
      done({ submittedForValidationAt: '2026-11-11T00:00:00.000Z' }),
      done({ submittedForValidationAt: '2026-11-11T12:00:00.000Z' }),
    ];
    expect(kpi(sumber(arr), '2026-11').medianValidasi).toBe(18); // median dari 24 dan 12 jam
  });
  it('laporan tanpa jejak pengajuan tidak ikut dihitung', () => {
    expect(kpi(sumber([done()]), '2026-11').medianValidasi).toBeNull();
  });
});

describe('MPR-02 · minimal 3 laporan di semua peringkat', () => {
  const arr = [
    done({ departmentId: 'qc-proses' }),
    done({ departmentId: 'produksi' }),
    done({ departmentId: 'produksi' }),
    done({ departmentId: 'produksi' }),
    laporan({ id: 'p4', departmentId: 'produksi' }),
  ];
  it('departemen dengan 1 laporan dan rasio 100% tidak lagi menjadi juara', () => {
    const p = peringkatDept(sumber(arr), '2026-11');
    expect(p.map((x) => [x.departmentId, x.cukup, Math.round(x.rasio)])).toEqual([
      ['produksi', true, 75],
      ['qc-proses', false, 100],
    ]);
  });
});

describe('peringkat lain', () => {
  it('paling responsif minimal 3 laporan', () => {
    const arr = [laporan({ id: 'a' }), laporan({ id: 'b' }), laporan({ id: 'c' }), laporan({ id: 'd' })];
    const s = sumber(arr, { history: (id) => (id === 'd' ? [h(id, '2026-11-20T02:10:00.000Z', 'ldr-eng')] : [h(id, '2026-11-20T05:05:00.000Z')]) });
    expect(palingResponsif(s, '2026-11')).toEqual([{ userId: 'kry-eng', n: 3, medianJam: 3, apresiasi: 0 }]);
  });
  it('peringkat departemen memakai rasio tervalidasi', () => {
    const arr = [done({ departmentId: 'produksi' }), laporan({ id: 'p', departmentId: 'produksi' }), done({ departmentId: 'qc-proses' })];
    expect(peringkatDept(sumber(arr), '2026-11').map((x) => [x.departmentId, x.rasio])).toEqual([['qc-proses', 100], ['produksi', 50]]);
  });
});

describe('data seed', () => {
  const seed = buatLaporan('2026-11-25', NOW);
  it('Tertutup sendiri dan Diselesaikan sendiri = 0', () => {
    expect(tertutupSendiri(seed.reports)).toEqual([]);
    expect(diselesaikanSendiri(seed.reports)).toEqual([]);
  });
});
