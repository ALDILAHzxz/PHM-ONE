import { describe, expect, it } from 'vitest';
import {
  agingHari, alasanEskalasi, canTransition, hariKerjaBerlalu, isOverdue, lewatTargetHari, syaratAjukanSelesai, tambahHariKerja,
  targetDariPriority, tingkatEskalasiOverdue, TRANSITIONS, validatorSah,
} from '@/lib/report/status';
import type { ReportStatus } from '@/lib/types';
import { laporan, NOW, SEMUA, U, user } from './bantu';

describe('mesin status §5.1', () => {
  const sah: [ReportStatus, ReportStatus][] = [
    ['OPEN', 'ON_PROGRESS'], ['OPEN', 'CANCELLED'],
    ['ON_PROGRESS', 'WAITING'], ['ON_PROGRESS', 'PENDING_VALIDATION'], ['ON_PROGRESS', 'CANCELLED'],
    ['WAITING', 'ON_PROGRESS'], ['WAITING', 'PENDING_VALIDATION'], ['WAITING', 'CANCELLED'],
    ['PENDING_VALIDATION', 'COMPLETED'], ['PENDING_VALIDATION', 'ON_PROGRESS'],
  ];
  const semua = Object.keys(TRANSITIONS) as ReportStatus[];
  for (const a of semua)
    for (const b of semua) {
      const ok = sah.some(([x, y]) => x === a && y === b);
      it(`${a} → ${b}: ${ok ? 'sah' : 'ditolak'}`, () => expect(canTransition(a, b)).toBe(ok));
    }

  it('COMPLETED hanya bisa dicapai dari PENDING_VALIDATION (M3 = 0)', () => {
    expect(semua.filter((s) => canTransition(s, 'COMPLETED'))).toEqual(['PENDING_VALIDATION']);
  });
});

describe('turunan', () => {
  it('overdue', () => {
    expect(isOverdue({ dueDate: '2026-11-24', status: 'OPEN' }, '2026-11-25')).toBe(true);
    expect(isOverdue({ dueDate: '2026-11-25', status: 'OPEN' }, '2026-11-25')).toBe(false);
    expect(isOverdue({ dueDate: '2026-11-24', status: 'PENDING_VALIDATION' }, '2026-11-25')).toBe(true);
    expect(isOverdue({ dueDate: '2026-11-24', status: 'COMPLETED' }, '2026-11-25')).toBe(false);
    expect(isOverdue({ dueDate: '2026-11-24', status: 'CANCELLED' }, '2026-11-25')).toBe(false);
    expect(isOverdue({ dueDate: null, status: 'OPEN' }, '2026-11-25')).toBe(false);
  });
  it('aging memakai tanggal WIB', () => {
    expect(agingHari(laporan({ reportedAt: '2026-11-19T18:00:00.000Z' }), '2026-11-25')).toBe(5);
  });
});

describe('syarat Ajukan Selesai', () => {
  const lengkap = { jenis: 'MASALAH' as const, rootCause: 'a', actionDescription: 'b', completionDate: '2026-11-25', fotoAfter: 1 };
  const f = (d: Partial<Parameters<typeof syaratAjukanSelesai>[0]>) => syaratAjukanSelesai({ ...lengkap, ...d }, '2026-11-25').map((x) => x.field);
  it('lengkap', () => expect(f({})).toEqual([]));
  it('semua kosong', () =>
    expect(syaratAjukanSelesai({ jenis: 'MASALAH', fotoAfter: 0 }, '2026-11-25').map((x) => x.field)).toEqual([
      'rootCause', 'actionDescription', 'completionDate', 'fotoAfter',
    ]));
  it('tanggal selesai tidak boleh besok', () => expect(f({ completionDate: '2026-11-26' })).toEqual(['completionDate']));
  it('Improvement: root cause opsional, foto After tetap wajib', () => {
    expect(f({ jenis: 'IMPROVEMENT', rootCause: '' })).toEqual([]);
    expect(f({ jenis: 'IMPROVEMENT', rootCause: '', fotoAfter: 0 })).toEqual(['fotoAfter']);
  });
  it('spasi bukan isian', () => expect(f({ rootCause: '   ' })).toEqual(['rootCause']));
});

describe('validator dan eskalasi', () => {
  const p = laporan({ status: 'PENDING_VALIDATION', submittedForValidationById: 'kry-eng', submittedForValidationAt: '2026-11-24T03:00:00.000Z' });
  it('validator sah = Kadept departemen PIC yang tidak terlibat', () => expect(validatorSah(p, SEMUA).map((u) => u.id)).toEqual(['kdp-eng']));
  it('dua departemen PIC: Kadept lain tetap sah, tidak dieskalasi', () => {
    const q = { ...p, picDepartmentIds: ['engineering', 'qc-proses'], createdById: 'kdp-eng' };
    expect(validatorSah(q, SEMUA).map((u) => u.id)).toEqual(['kdp-qc']);
    expect(alasanEskalasi(q, SEMUA, NOW)).toBeNull();
  });
  it('Kadept pelapor', () => expect(alasanEskalasi({ ...p, createdById: 'kdp-eng' }, SEMUA, NOW)).toBe('KADEPT_PELAPOR'));
  it('Kadept ikut menangani', () => expect(alasanEskalasi({ ...p, picUserIds: ['kdp-eng'] }, SEMUA, NOW)).toBe('KADEPT_PIC'));
  it('tanpa Kadept aktif', () => {
    const users = SEMUA.map((u) => (u.id === 'kdp-eng' ? user('kdp-eng', 'KADEPT', 'engineering', { status: 'INACTIVE' }) : u));
    expect(alasanEskalasi(p, users, NOW)).toBe('TANPA_KADEPT');
  });
  it('PIC department = department pelapor tetap divalidasi Kadept itu', () => {
    const q = laporan({ ...p, picDepartmentIds: ['produksi'], picUserIds: [], submittedForValidationById: 'ldr-prod' });
    expect(validatorSah(q, SEMUA)).toEqual([U.kdpProd]);
  });
  it('hari kerja: Jumat → Rabu = 3, akhir pekan tidak dihitung', () => {
    expect(hariKerjaBerlalu('2026-11-20T03:00:00Z', NOW)).toBe(3);
    expect(hariKerjaBerlalu('2026-11-19T03:00:00Z', NOW)).toBe(4);
  });
  it('tepat 3 hari kerja belum dieskalasi, lebih dari 3 dieskalasi', () => {
    expect(alasanEskalasi({ ...p, submittedForValidationAt: '2026-11-20T03:00:00Z' }, SEMUA, NOW)).toBeNull();
    expect(alasanEskalasi({ ...p, submittedForValidationAt: '2026-11-19T03:00:00Z' }, SEMUA, NOW)).toBe('LEWAT_BATAS');
  });
  it('status selain PENDING_VALIDATION tidak pernah dieskalasi', () => expect(alasanEskalasi({ ...p, status: 'ON_PROGRESS' }, SEMUA, NOW)).toBeNull());
});

describe('DSH-03 · lewat target', () => {
  it('nol bila belum lewat atau tanpa target', () => {
    expect(lewatTargetHari(laporan({ dueDate: '2026-11-30' }), '2026-11-25')).toBe(0);
    expect(lewatTargetHari(laporan({ dueDate: null }), '2026-11-25')).toBe(0);
  });
  it('dihitung dari dueDate, bukan dari tanggal kejadian', () => {
    expect(lewatTargetHari(laporan({ dueDate: '2026-11-20' }), '2026-11-25')).toBe(5);
    expect(agingHari(laporan({ reportedAt: '2026-11-10T00:00:00.000Z' }), '2026-11-25')).toBe(15);
  });
  it('berhenti pada tanggal validasi untuk laporan yang sudah selesai', () => {
    const r = laporan({ dueDate: '2026-11-20', status: 'COMPLETED', verifiedAt: '2026-11-22T03:00:00.000Z' });
    expect(lewatTargetHari(r, '2026-12-31')).toBe(2);
  });
});

describe('ALR-04 · target dari priority dan eskalasi bertingkat (aturan demo)', () => {
  it('hari kerja, akhir pekan dilewati', () => {
    // 2026-11-20 Jumat → +1 hari kerja = Senin 23.
    expect(tambahHariKerja('2026-11-20', 1)).toBe('2026-11-23');
    expect(targetDariPriority('2026-11-20', 'CRITICAL')).toBe('2026-11-23');
    expect(targetDariPriority('2026-11-20', 'HIGH')).toBe('2026-11-25');
  });
  it('belum lewat target: tanpa tingkat', () => expect(tingkatEskalasiOverdue(laporan({ dueDate: '2026-11-30' }), '2026-11-25')).toBeNull());
  it('lewat 1 hari kerja → Kadept, 3 hari kerja → Pimpinan', () => {
    expect(tingkatEskalasiOverdue(laporan({ dueDate: '2026-11-24' }), '2026-11-25')).toBe('KADEPT');
    expect(tingkatEskalasiOverdue(laporan({ dueDate: '2026-11-20' }), '2026-11-25')).toBe('PIMPINAN');
  });
  it('laporan yang sudah selesai tidak dieskalasi', () =>
    expect(tingkatEskalasiOverdue(laporan({ dueDate: '2026-11-20', status: 'COMPLETED' }), '2026-11-25')).toBeNull());
});
