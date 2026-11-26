import { describe, expect, it } from 'vitest';
import { analisis } from '@/lib/analysis';
import { laporan } from './bantu';

const r = (id: string, lain = {}) => laporan({ id, machineId: `m-${id}`, description: `Masalah unik ${id}`, ...lain });

describe('ANL-01', () => {
  it('total harian, corrective/preventive, batas hari WIB', () => {
    const h = analisis(
      [r('a', { reportedAt: '2026-11-19T17:30:00.000Z' }), r('b', { reportedAt: '2026-11-20T10:00:00.000Z', jenis: 'IMPROVEMENT' })],
      '2026-11-19', '2026-11-21',
    );
    expect(h.harian).toEqual([
      { tanggal: '2026-11-19', total: 0, corrective: 0, preventive: 0 },
      { tanggal: '2026-11-20', total: 2, corrective: 1, preventive: 1 },
      { tanggal: '2026-11-21', total: 0, corrective: 0, preventive: 0 },
    ]);
  });
  it('masalah berulang: mesin atau deskripsi sama minimal 2 kali', () => {
    const h = analisis([r('a', { machineId: 'x' }), r('b', { machineId: 'x' }), r('c', { description: 'Sama  persis' }), r('d', { description: 'sama persis' }), r('e')], '2026-11-01', '2026-11-30');
    expect(h.berulang).toEqual([{ jenis: 'deskripsi', kunci: 'sama persis', n: 2 }, { jenis: 'mesin', kunci: 'x', n: 2 }]);
    expect(h.nBerulang).toBe(4);
  });
  it('completion rate dan rata-rata hanya dari yang tervalidasi orang lain', () => {
    const selesai = { status: 'COMPLETED', submittedForValidationById: 'kry-eng', verifiedById: 'kdp-eng', verifiedAt: '2026-11-21T02:05:00.000Z' };
    const h = analisis([r('a', selesai), r('b', { ...selesai, verifiedById: 'kry-eng' }), r('c'), r('d')], '2026-11-01', '2026-11-30');
    expect(h.completionRate).toBe(25);
    expect(h.rataSelesai).toBe(24);
  });
});
