import { describe, expect, it } from 'vitest';
import { penerima, type Peristiwa } from '@/lib/notifications/recipients';
import type { PurchaseOrder } from '@/lib/types';
import { DEPARTMENTS } from '@/lib/data/seed/master';
import { laporan, NOW, SEMUA, user } from './bantu';

const k = { users: SEMUA, departments: DEPARTMENTS, subscriptions: [{ subscriberId: 'ldr-qc', picUserId: 'kry-eng' }], now: NOW };
const ids = (p: Peristiwa) => penerima(p, k).map((x) => x.userId).sort();

describe('NOTIF-01 laporan baru', () => {
  const p: Peristiwa = { jenis: 'LAPORAN_BARU', report: laporan(), actorId: 'kry-prod' };
  it('hanya departemen PIC, PIC bernama, dan Kadept pelapor', () =>
    expect(ids(p)).toEqual(['kdp-eng', 'kdp-prod', 'kry-eng', 'kry-eng2', 'ldr-eng']));
  it('tidak menyentuh departemen yang tidak terkait, Pimpinan, atau Admin', () => {
    for (const x of ['kry-qc', 'ldr-qc', 'kdp-qc', 'ldr-pur', 'pmp', 'adm']) expect(ids(p)).not.toContain(x);
  });
  it('PIC bernama mendapat jenis ASSIGNED_AS_PIC', () => expect(penerima(p, k).find((x) => x.userId === 'kry-eng')?.type).toBe('ASSIGNED_AS_PIC'));
  it('alasan menyebut departemen', () => expect(penerima(p, k).find((x) => x.userId === 'ldr-eng')?.reason).toContain('Engineering'));
  it('pelaku tidak menotifikasi dirinya', () => expect(ids({ ...p, actorId: 'kdp-prod' })).not.toContain('kdp-prod'));
  it('atas nama: anggota tim diberi tahu', () =>
    expect(penerima({ ...p, report: laporan({ reportedForId: 'kry-qc' }) }, k).find((x) => x.userId === 'kry-qc')?.reason).toContain('dicatat oleh'));
  it('pengguna nonaktif dilewati', () => {
    const users = [...SEMUA, user('mati', 'KARYAWAN', 'engineering', { status: 'INACTIVE' })];
    expect(penerima(p, { ...k, users }).map((x) => x.userId)).not.toContain('mati');
  });
  it('tidak ada penerima ganda', () => expect(new Set(ids(p)).size).toBe(ids(p).length));
});

describe('ALR-05 · pengingat antrean validasi', () => {
  const r = laporan({ status: 'PENDING_VALIDATION', submittedForValidationById: 'kry-eng', submittedForValidationAt: '2026-11-24T03:00:00.000Z' });
  it('mengingatkan Kadept yang sah, menyebut lamanya', () => {
    const hasil = penerima({ jenis: 'ANTREAN_VALIDASI', report: r, hariKerja: 1 }, k);
    expect(hasil.map((x) => x.userId)).toEqual(['kdp-eng']);
    expect(hasil[0].reason).toContain('1 hari kerja');
    expect(hasil[0].type).toBe('NEED_VALIDATION');
  });
  it('yang sudah lewat batas ikut dibawa ke Pimpinan', () => {
    const lama = { ...r, submittedForValidationAt: '2026-11-19T03:00:00.000Z' };
    expect(ids({ jenis: 'ANTREAN_VALIDASI', report: lama, hariKerja: 4 })).toEqual(['kdp-eng', 'pmp']);
  });
});

describe('peristiwa lain', () => {
  it('status berubah: pembuat, atas nama, PIC, subscriber', () =>
    expect(ids({ jenis: 'STATUS_BERUBAH', report: laporan({ reportedForId: 'kry-qc' }), actorId: 'ldr-eng' })).toEqual(['kry-eng', 'kry-prod', 'kry-qc', 'ldr-qc']));
  it('ajukan selesai → Kadept PIC', () =>
    expect(ids({ jenis: 'AJUKAN_SELESAI', report: laporan({ status: 'PENDING_VALIDATION', submittedForValidationById: 'kry-eng' }), actorId: 'kry-eng' })).toEqual(['kdp-eng']));
  it('ajukan selesai saat eskalasi → Pimpinan', () =>
    expect(
      ids({ jenis: 'AJUKAN_SELESAI', report: laporan({ status: 'PENDING_VALIDATION', createdById: 'kdp-eng', submittedForValidationById: 'kry-eng' }), actorId: 'kry-eng' }),
    ).toEqual(['pmp']));
  it('divalidasi/ditolak → pembuat, atas nama, PIC', () => {
    const report = laporan({ reportedForId: 'kry-qc', submittedForValidationById: 'kry-eng' });
    expect(ids({ jenis: 'DIVALIDASI', report, actorId: 'kdp-eng' })).toEqual(['kry-eng', 'kry-prod', 'kry-qc']);
    expect(ids({ jenis: 'DITOLAK', report, actorId: 'kdp-eng' })).toEqual(['kry-eng', 'kry-prod', 'kry-qc']);
  });
  it('overdue → PIC + Kadept PIC', () => expect(ids({ jenis: 'OVERDUE', report: laporan() })).toEqual(['kdp-eng', 'kry-eng']));
  it('ALR-04: eskalasi tingkat Pimpinan menambah Pimpinan, bukan menggantikan', () =>
    expect(ids({ jenis: 'OVERDUE', report: laporan(), tingkat: 'PIMPINAN' })).toEqual(['kdp-eng', 'kry-eng', 'pmp']));
  it('ALR-04: tingkat Kadept belum menyentuh Pimpinan', () =>
    expect(ids({ jenis: 'OVERDUE', report: laporan(), tingkat: 'KADEPT' })).toEqual(['kdp-eng', 'kry-eng']));
  it('PO dibuat → pengelola PO + Pimpinan', () =>
    expect(ids({ jenis: 'PO_DIBUAT', po: {} as PurchaseOrder, actorId: 'adm' })).toEqual(['ldr-pur', 'pmp']));
});
