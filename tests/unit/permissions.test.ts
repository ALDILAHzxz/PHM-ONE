import { describe, expect, it } from 'vitest';
import { assertCan, can, dalamLingkup, ForbiddenError, isPic, type Aksi, type Aktor } from '@/lib/auth/permissions';
import { bolehRute, pathAman } from '@/lib/auth/routes';
import { laporan, NOW, SEMUA, U } from './bantu';

const r = laporan();
const s = { report: r, users: SEMUA, now: NOW };

/** Matriks PRD §4.2 pada laporan dept Produksi → PIC Engineering (kry-eng). */
const MATRIKS: [Aksi, Partial<Record<keyof typeof U, boolean>>][] = [
  ['department.filter', { kryProd: false, ldrProd: false, kdpProd: false, pmp: true, adm: true }],
  // ALR-01: Karyawan boleh MEMBACA laporan departemennya sendiri dan laporan yang
  // di-PIC-kan ke departemennya (kryEng2), tapi tetap tidak boleh mengubahnya.
  // Karyawan departemen lain (kryQc) tetap tertutup.
  ['report.view', { kryProd: true, ldrProd: true, kdpProd: true, kryEng: true, kryEng2: true, ldrEng: true, kdpEng: true, kryQc: false, ldrQc: false, kdpQc: false, pmp: true, adm: true }],
  ['report.create', { kryProd: true, ldrProd: true, kdpProd: true, pmp: false, adm: true }],
  ['report.createOnBehalf', { kryProd: false, ldrProd: true, kdpProd: true, pmp: false, adm: true }],
  ['report.edit', { kryProd: true, ldrProd: true, kdpProd: true, kryEng: false, ldrEng: false, kdpEng: false, pmp: false, adm: true }],
  ['report.handle', { kryProd: false, ldrProd: false, kryEng: true, kryEng2: false, ldrEng: true, kdpEng: true, ldrQc: false, pmp: false, adm: true }],
  ['report.submit', { kryProd: false, kryEng: true, kryEng2: false, ldrEng: true, kdpEng: true, pmp: false, adm: false }],
  // Revisi tahap 2 (4): pembuat laporan OPEN (kryProd) kini boleh membatalkannya.
  ['report.cancel', { kryProd: true, ldrProd: true, kdpProd: true, ldrEng: false, kdpEng: false, pmp: false, adm: true }],
  ['validation.view', { kryProd: false, ldrProd: false, kdpProd: true, pmp: true, adm: false }],
  ['myproblem.view', { kryProd: true, ldrProd: true, kdpProd: true, pmp: false, adm: false }],
  ['analysis.view', { kryProd: false, ldrProd: true, kdpProd: true, pmp: true, adm: true }],
  ['report.export', { kryProd: false, ldrProd: true, kdpProd: true, pmp: true, adm: true }],
  ['po.view', { kryProd: false, ldrProd: false, ldrPur: true, pmp: true, adm: true }],
  ['po.manage', { kryProd: false, ldrPur: true, pmp: false, adm: true }],
  ['admin.access', { kryProd: false, ldrProd: false, kdpProd: false, pmp: false, adm: true }],
  ['jarwo.map', { kryProd: false, ldrProd: true, kdpProd: true, pmp: false, adm: true }],
];

describe('matriks izin §4.2', () => {
  for (const [aksi, harapan] of MATRIKS)
    for (const [siapa, boleh] of Object.entries(harapan))
      it(`${siapa} ${boleh ? 'boleh' : 'tidak boleh'} ${aksi}`, () => {
        expect(can(U[siapa as keyof typeof U], aksi, s)).toBe(boleh);
      });
});

describe('validasi §5.2 & §5.3', () => {
  const p = laporan({ status: 'PENDING_VALIDATION', submittedForValidationById: 'kry-eng', submittedForValidationAt: '2026-11-24T03:00:00.000Z' });
  const c = (u: Aktor, rep = p) => can(u, 'report.validate', { report: rep, users: SEMUA, now: NOW });

  it('hanya Kadept departemen PIC', () => {
    expect(c(U.kdpEng)).toBe(true);
    expect(c(U.kdpProd)).toBe(false);
    expect(c(U.ldrEng)).toBe(false);
    expect(c(U.kryEng)).toBe(false);
    expect(c(U.adm)).toBe(false);
    expect(c(U.pmp)).toBe(false);
  });

  it('Kadept yang membuat laporan ditolak, Pimpinan boleh lewat eskalasi', () => {
    const milik = { ...p, createdById: 'kdp-eng' };
    expect(c(U.kdpEng, milik)).toBe(false);
    expect(c(U.pmp, milik)).toBe(true);
  });

  it('Kadept yang mengajukan atau menjadi PIC ditolak', () => {
    expect(c(U.kdpEng, { ...p, submittedForValidationById: 'kdp-eng' })).toBe(false);
    expect(c(U.kdpEng, { ...p, picUserIds: ['kdp-eng'] })).toBe(false);
  });

  it('Pimpinan boleh setelah lebih dari 3 hari kerja', () => {
    expect(c(U.pmp, { ...p, submittedForValidationAt: '2026-11-18T03:00:00.000Z' })).toBe(true);
    expect(c(U.kdpEng, { ...p, submittedForValidationAt: '2026-11-18T03:00:00.000Z' })).toBe(true);
  });

  it('assertCan melempar 403', () => {
    try {
      assertCan(U.kryProd, 'report.validate', { report: p, users: SEMUA, now: NOW });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ForbiddenError);
      expect((e as ForbiddenError).status).toBe(403);
    }
  });
});

describe('aturan lain', () => {
  it('ubah laporan hanya saat OPEN', () => {
    expect(can(U.kryProd, 'report.edit', { report: laporan({ status: 'ON_PROGRESS' }) })).toBe(false);
    expect(can(U.adm, 'report.edit', { report: laporan({ status: 'ON_PROGRESS' }) })).toBe(false);
  });

  it('batal hanya sebelum menunggu validasi', () => {
    for (const [status, ok] of [['OPEN', true], ['ON_PROGRESS', true], ['WAITING', true], ['PENDING_VALIDATION', false], ['COMPLETED', false], ['CANCELLED', false]] as const)
      expect(can(U.kdpProd, 'report.cancel', { report: laporan({ status }) })).toBe(ok);
  });

  it('revisi tahap 2 (4): pelapor membatalkan laporannya sendiri hanya saat OPEN', () => {
    for (const [status, ok] of [['OPEN', true], ['ON_PROGRESS', false], ['WAITING', false], ['PENDING_VALIDATION', false], ['COMPLETED', false], ['CANCELLED', false]] as const) {
      expect(can(U.kryProd, 'report.cancel', { report: laporan({ status }) })).toBe(ok);
      // predikat tombol = predikat "Ubah Laporan"
      expect(can(U.kryProd, 'report.edit', { report: laporan({ status }) })).toBe(ok);
    }
    // Bukan pembuat (rekan sedepartemen, PIC) → ditolak.
    expect(can(U.kryProd, 'report.cancel', { report: laporan({ createdById: 'orang-lain' }) })).toBe(false);
    expect(can(U.kryEng, 'report.cancel', { report: laporan() })).toBe(false);
    // Pimpinan tidak pernah lewat jalur pelapor, sama seperti "Ubah Laporan".
    expect(can(U.pmp, 'report.cancel', { report: laporan({ createdById: U.pmp.id }) })).toBe(false);
  });

  it('bukti After hanya oleh PIC saat ON PROGRESS', () => {
    const on = laporan({ status: 'ON_PROGRESS' });
    expect(can(U.kryEng, 'media.upload', { report: on, mediaKind: 'VIDEO_AFTER' })).toBe(true);
    expect(can(U.kryProd, 'media.upload', { report: on, mediaKind: 'FOTO_AFTER' })).toBe(false);
    expect(can(U.kryEng, 'media.upload', { report: laporan(), mediaKind: 'FOTO_AFTER' })).toBe(false);
  });

  it('arsip butuh ditutup > 30 hari dan role Kadept/Admin', () => {
    const c = laporan({ status: 'COMPLETED' });
    expect(can(U.kdpEng, 'report.archive', { report: c, closedAt: '2026-10-01T00:00:00Z', now: NOW })).toBe(true);
    expect(can(U.kdpEng, 'report.archive', { report: c, closedAt: '2026-11-10T00:00:00Z', now: NOW })).toBe(false);
    expect(can(U.ldrEng, 'report.archive', { report: c, closedAt: '2026-10-01T00:00:00Z', now: NOW })).toBe(false);
  });

  it('lapor atas nama hanya untuk departemen sendiri', () => {
    expect(can(U.ldrProd, 'report.createOnBehalf', { departmentId: 'produksi' })).toBe(true);
    expect(can(U.ldrProd, 'report.createOnBehalf', { departmentId: 'qc-proses' })).toBe(false);
  });

  it('Jarwo hanya dipetakan ke departemen sendiri', () => {
    expect(can(U.ldrProd, 'jarwo.map', { departmentId: 'produksi' })).toBe(true);
    expect(can(U.ldrProd, 'jarwo.map', { departmentId: 'qc-proses' })).toBe(false);
    expect(can(U.adm, 'jarwo.map', { departmentId: 'qc-proses' })).toBe(true);
  });

  it('PIC: nama tercantum atau Leader/Kadept departemen PIC', () => {
    expect(isPic(U.kryEng, r)).toBe(true);
    expect(isPic(U.kryEng2, r)).toBe(false);
    expect(isPic(U.ldrEng, r)).toBe(true);
    expect(isPic(U.adm, r)).toBe(false);
  });

  it('ruang lingkup mencakup laporan atas nama', () => {
    expect(dalamLingkup(U.kryQc, laporan({ reportedForId: 'kry-qc' }))).toBe(true);
  });
});

describe('penjaga rute §6.1', () => {
  const k = (role: Aktor['role'], canManagePo = false) => ({ role, canManagePo });
  it('rute role-terbatas', () => {
    expect(bolehRute('/admin/master', k('KARYAWAN'))).toBe(false);
    expect(bolehRute('/admin/master', k('ADMIN'))).toBe(true);
    expect(bolehRute('/validasi', k('KARYAWAN'))).toBe(false);
    expect(bolehRute('/validasi', k('KADEPT'))).toBe(true);
    expect(bolehRute('/reports/new', k('PIMPINAN'))).toBe(false);
    expect(bolehRute('/reports', k('PIMPINAN'))).toBe(true);
    expect(bolehRute('/analysis', k('KARYAWAN'))).toBe(false);
    expect(bolehRute('/purchasing/po', k('LEADER'))).toBe(false);
    expect(bolehRute('/purchasing/po', k('LEADER', true))).toBe(true);
    expect(bolehRute('/purchasing/po/new', k('PIMPINAN'))).toBe(false);
    expect(bolehRute('/administrasi', k('KARYAWAN'))).toBe(true);
  });
  it('tujuan next hanya path internal', () => {
    expect(pathAman('/reports?page=2', '/x')).toBe('/reports?page=2');
    expect(pathAman('//jahat.example', '/x')).toBe('/x');
    expect(pathAman('https://jahat.example', '/x')).toBe('/x');
    expect(pathAman('/\\jahat', '/x')).toBe('/x');
  });
});
