import { describe, expect, it } from 'vitest';
import { analisis, kunciBerulang, pecahKunciBerulang } from '@/lib/analysis';
import { laporan } from './bantu';

const r = (id: string, lain = {}) => laporan({ id, machineId: `m-${id}`, description: `Masalah unik ${id}`, ...lain });

describe('ANL-01', () => {
  it('corrective/preventive dari kolom CAPA, bukan dari jenis laporan', () => {
    const h = analisis(
      [
        r('a', { reportedAt: '2026-11-19T17:30:00.000Z', correctiveAction: 'Ganti dies' }),
        r('b', { reportedAt: '2026-11-20T10:00:00.000Z', correctiveAction: 'Setel ulang', preventiveAction: 'Tambah ceklis harian' }),
      ],
      '2026-11-19',
      '2026-11-21',
    );
    // Batas hari WIB: 19 Nov 17:30 UTC = 20 Nov 00:30 WIB.
    expect(h.harian).toEqual([
      { tanggal: '2026-11-19', total: 0, corrective: 0, preventive: 0 },
      { tanggal: '2026-11-20', total: 2, corrective: 2, preventive: 1 },
      { tanggal: '2026-11-21', total: 0, corrective: 0, preventive: 0 },
    ]);
  });

  it('jenis laporan tidak lagi dianggap corrective/preventive', () => {
    const h = analisis(
      [r('a', { reportedAt: '2026-11-20T10:00:00.000Z' }), r('b', { reportedAt: '2026-11-20T10:00:00.000Z', jenis: 'IMPROVEMENT' })],
      '2026-11-20',
      '2026-11-20',
    );
    expect(h.harian).toEqual([{ tanggal: '2026-11-20', total: 2, corrective: 0, preventive: 0 }]);
  });

  it('laporan selesai tanpa satu pun kolom CAPA ikut dihitung', () => {
    const selesai = { status: 'COMPLETED', submittedForValidationById: 'kry-eng', verifiedById: 'kdp-eng', verifiedAt: '2026-11-21T02:05:00.000Z' };
    const h = analisis([r('a', selesai), r('b', { ...selesai, preventiveAction: 'Ubah standar' }), r('c')], '2026-11-01', '2026-11-30');
    expect(h.tanpaCapa).toBe(1);
  });

  it('akibat di lini dijumlahkan (FRM-06)', () => {
    const h = analisis(
      [r('a', { ngQty: 12, downtimeMin: 30, lineStopped: true }), r('b', { ngQty: 3, downtimeMin: 0 }), r('c')],
      '2026-11-01',
      '2026-11-30',
    );
    expect([h.ngQty, h.downtimeMin, h.liniBerhenti]).toEqual([15, 30, 1]);
  });
});

describe('MPR-06 · masalah berulang per mesin + kategori', () => {
  it('kunci menggabungkan mesin dan kategori', () => {
    expect(kunciBerulang(laporan({ machineId: 'x', categoryId: 'dies' }))).toBe('x|dies');
    expect(kunciBerulang(laporan({ machineId: 'x', categoryId: null }))).toBe('x|-');
    expect(pecahKunciBerulang('x|dies')).toEqual({ machineId: 'x', categoryId: 'dies' });
    expect(pecahKunciBerulang('x|-')).toEqual({ machineId: 'x', categoryId: null });
  });

  it('mesin atau deskripsi sama minimal 2 kali', () => {
    const h = analisis(
      [r('a', { machineId: 'x' }), r('b', { machineId: 'x' }), r('c', { description: 'Sama  persis' }), r('d', { description: 'sama persis' }), r('e')],
      '2026-11-01',
      '2026-11-30',
    );
    expect(h.berulang).toEqual([
      { jenis: 'deskripsi', kunci: 'sama persis', n: 2 },
      { jenis: 'mesin-kategori', kunci: 'x|dies', n: 2 },
    ]);
    expect(h.nBerulang).toBe(4);
  });

  it('mesin sama tapi kategori berbeda bukan masalah berulang', () => {
    const h = analisis([r('a', { machineId: 'x', categoryId: 'dies' }), r('b', { machineId: 'x', categoryId: 'material' })], '2026-11-01', '2026-11-30');
    expect(h.berulang).toEqual([]);
    expect(h.nBerulang).toBe(0);
  });
});

describe('ANL-01 · penyelesaian', () => {
  it('completion rate dan rata-rata hanya dari yang tervalidasi orang lain', () => {
    const selesai = { status: 'COMPLETED', submittedForValidationById: 'kry-eng', verifiedById: 'kdp-eng', verifiedAt: '2026-11-21T02:05:00.000Z' };
    const h = analisis([r('a', selesai), r('b', { ...selesai, verifiedById: 'kry-eng' }), r('c'), r('d')], '2026-11-01', '2026-11-30');
    expect(h.completionRate).toBe(25);
    expect(h.rataSelesai).toBe(24);
  });
});
