import { describe, expect, it } from 'vitest';
import { urutkan } from '@/lib/data/repositories/reports';
import { agingHari, isOverdue, lewatTargetHari, waktuBatal } from '@/lib/report/status';
import { buatLaporan } from '@/lib/data/seed/reports';
import type { ProblemReport } from '@/lib/types';
import { laporan, NOW } from './bantu';

/** Revisi tahap 2 (5): CANCELLED tidak pernah "Lewat target"; aging berhenti saat batal. */
const HARI_INI = '2026-12-13';

describe('lewatTargetHari', () => {
  it('CANCELLED selalu 0, walau target sudah lama lewat', () => {
    expect(lewatTargetHari(laporan({ status: 'CANCELLED', dueDate: '2026-10-01' }), HARI_INI)).toBe(0);
  });
  it('status lain tidak berubah', () => {
    expect(lewatTargetHari(laporan({ status: 'OPEN', dueDate: '2026-12-10' }), HARI_INI)).toBe(3);
    expect(lewatTargetHari(laporan({ status: 'COMPLETED', dueDate: '2026-12-01', verifiedAt: '2026-12-05T03:00:00Z' }), HARI_INI)).toBe(4);
  });
  it('KPI Overdue (isOverdue) memang tidak menghitung CANCELLED — sebelum maupun sesudah', () => {
    expect(isOverdue(laporan({ status: 'CANCELLED', dueDate: '2026-10-01' }), HARI_INI)).toBe(false);
  });
});

describe('agingHari — hanya cabang CANCELLED yang berubah', () => {
  const dibuat = '2026-09-28T09:44:00Z';
  it('CANCELLED berhenti pada waktu pembatalan', () => {
    const r = laporan({ status: 'CANCELLED', reportedAt: dibuat });
    expect(agingHari(r, HARI_INI, '2026-10-03T08:00:00Z')).toBe(5);
    expect(agingHari({ ...r, cancelledAt: '2026-10-03T08:00:00Z' }, HARI_INI)).toBe(5);
  });
  it('CANCELLED tanpa waktu batal yang diketahui: perilaku lama (sampai hari ini)', () => {
    expect(agingHari(laporan({ status: 'CANCELLED', reportedAt: dibuat }), HARI_INI)).toBe(76);
  });
  it('OPEN dan COMPLETED tetap seperti dulu', () => {
    expect(agingHari(laporan({ status: 'OPEN', reportedAt: dibuat }), HARI_INI)).toBe(76);
    expect(agingHari(laporan({ status: 'COMPLETED', reportedAt: dibuat, verifiedAt: '2026-10-04T11:13:00Z' }), HARI_INI)).toBe(6);
    // Argumen akhirBatal diabaikan untuk status selain CANCELLED.
    expect(agingHari(laporan({ status: 'OPEN', reportedAt: dibuat }), HARI_INI, '2026-10-01T00:00:00Z')).toBe(76);
  });
});

describe('waktuBatal — urutan cadangan', () => {
  const riwayat = [
    { toStatus: undefined, createdAt: '2026-10-09T00:00:00Z' },
    { toStatus: 'ON_PROGRESS' as const, createdAt: '2026-10-01T00:00:00Z' },
    { toStatus: 'CANCELLED' as const, createdAt: '2026-10-05T00:00:00Z' },
  ];
  it('1. cancelledAt', () => {
    expect(waktuBatal({ status: 'CANCELLED', cancelledAt: '2026-10-06T00:00:00Z' }, riwayat)).toEqual({ iso: '2026-10-06T00:00:00Z', sumber: 'cancelledAt' });
  });
  it('2. entri perubahan status terakhir di Riwayat (entri tanpa status diabaikan)', () => {
    expect(waktuBatal({ status: 'CANCELLED' }, riwayat)).toEqual({ iso: '2026-10-05T00:00:00Z', sumber: 'riwayat' });
  });
  it('3. updatedAt, lalu null', () => {
    expect(waktuBatal({ status: 'CANCELLED', updatedAt: '2026-10-07T00:00:00Z' }, [])).toEqual({ iso: '2026-10-07T00:00:00Z', sumber: 'updatedAt' });
    expect(waktuBatal({ status: 'CANCELLED' }, [])).toBeNull();
    expect(waktuBatal({ status: 'OPEN', cancelledAt: 'x' }, riwayat)).toBeNull();
  });
});

describe('urutan "Target terdekat"', () => {
  it('belum selesai di atas (target terdekat dulu), COMPLETED & CANCELLED di bawah, juga urut target', () => {
    const r = (id: string, status: ProblemReport['status'], dueDate: string | null) =>
      laporan({ id, reportNumber: id, status, dueDate, reportedAt: '2026-12-01T00:00:00Z' });
    const hasil = urutkan(
      [
        r('batal-awal', 'CANCELLED', '2026-09-01'),
        r('open-jauh', 'OPEN', '2026-12-30'),
        r('selesai-awal', 'COMPLETED', '2026-09-15'),
        r('valid-dekat', 'PENDING_VALIDATION', '2026-12-02'),
        r('open-tanpa', 'OPEN', null),
        r('jalan-lewat', 'ON_PROGRESS', '2026-11-01'),
        r('selesai-akhir', 'COMPLETED', '2026-12-20'),
      ],
      'target',
    ).map((x) => x.id);
    expect(hasil).toEqual(['jalan-lewat', 'valid-dekat', 'open-jauh', 'open-tanpa', 'batal-awal', 'selesai-awal', 'selesai-akhir']);
  });
});

describe('data seed: cadangan waktu batal yang dipakai', () => {
  it('semua laporan CANCELLED seed memakai cadangan ke-2 (entri status terakhir di Riwayat)', () => {
    const seed = buatLaporan('2026-12-13', NOW);
    const batal = seed.reports.filter((r) => r.status === 'CANCELLED');
    expect(batal.length).toBeGreaterThan(0);
    for (const r of batal) {
      const w = waktuBatal(r, seed.history.filter((h) => h.reportId === r.id));
      expect(w?.sumber, r.reportNumber).toBe('riwayat');
      // Aging berhenti: tidak lebih dari selisih dibuat → dibatalkan.
      expect(agingHari(r, '2026-12-13', w!.iso)).toBeLessThanOrEqual(agingHari(r, '2026-12-13'));
    }
  });
});
