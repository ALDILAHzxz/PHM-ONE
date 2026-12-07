import { describe, expect, it } from 'vitest';
import { STATUSES } from '@/lib/constants';
import { selisihHari } from '@/lib/format';
import { CATEGORIES, DEPARTMENTS, LOCATIONS, MACHINES, USERS } from '@/lib/data/seed/master';
import { buatJarwo, buatPo } from '@/lib/data/seed/lain';
import { buatLaporan } from '@/lib/data/seed/reports';
import { syaratAjukanSelesai, terlibatLangsung } from '@/lib/report/status';
import { NOW } from './bantu';

const HARI = '2026-11-25';
const seed = buatLaporan(HARI, NOW);

describe('seed (PRD §7)', () => {
  it('jumlah minimum', () => {
    expect(DEPARTMENTS).toHaveLength(11);
    expect(LOCATIONS.length).toBeGreaterThanOrEqual(8);
    expect(MACHINES.length).toBeGreaterThanOrEqual(15);
    // FRM-03: 13 kategori penyebab + "Lainnya".
    expect(CATEGORIES).toHaveLength(14);
    expect(seed.reports.length).toBeGreaterThanOrEqual(120);
    expect(buatJarwo(HARI, buatLaporan(HARI, NOW).reports).length).toBeGreaterThanOrEqual(20);
    expect(buatPo(HARI, seed.reports, 'x').length).toBeGreaterThanOrEqual(6);
  });
  it('deterministik', () => expect(buatLaporan(HARI, NOW)).toEqual(seed));
  it('semua status dan 3 bulan terwakili', () => {
    for (const s of STATUSES) expect(seed.reports.some((r) => r.status === s)).toBe(true);
    expect(Math.max(...seed.reports.map((r) => selisihHari(r.reportedAt, HARI)))).toBeGreaterThan(80);
  });
  it('cukup untuk uji NAV-01: QC Proses OPEN minimal 41 laporan', () =>
    expect(seed.reports.filter((r) => r.departmentId === 'qc-proses' && r.status === 'OPEN').length).toBeGreaterThan(40));
  it('nomor unik dan tidak ada waktu di masa depan', () => {
    expect(new Set(seed.reports.map((r) => r.reportNumber)).size).toBe(seed.reports.length);
    for (const h of seed.history) expect(Date.parse(h.createdAt)).toBeLessThanOrEqual(NOW.getTime());
  });
  it('M3: setiap COMPLETED divalidasi orang yang tidak terlibat', () => {
    for (const r of seed.reports.filter((x) => x.status === 'COMPLETED')) {
      expect(r.verifiedById).toBeTruthy();
      expect(terlibatLangsung(r.verifiedById!, r)).toBe(false);
    }
  });
  it('yang diajukan memenuhi syarat Ajukan Selesai', () => {
    for (const r of seed.reports.filter((x) => x.status === 'PENDING_VALIDATION' || x.status === 'COMPLETED'))
      expect(syaratAjukanSelesai({ ...r, fotoAfter: seed.media.filter((m) => m.reportId === r.id && m.kind === 'FOTO_AFTER').length }, HARI)).toEqual([]);
  });
  it('PIC bernama selalu anggota departemen PIC', () => {
    for (const r of seed.reports)
      for (const id of r.picUserIds) expect(r.picDepartmentIds).toContain(USERS.find((u) => u.id === id)!.departmentId);
  });
});
