import { describe, expect, it } from 'vitest';
import { hariTren } from '@/lib/data/repositories/dashboard';
import { galatRentang, rentangPeriode } from '@/lib/report/query';

/** Revisi tahap 2 (3): satu penerjemah periode untuk daftar, grafik, dan judul. */
const NOW = '2026-12-13';
const r = (p: string, dari?: string, sampai?: string) => rentangPeriode({ p, dari, sampai }, NOW);

describe('rentangPeriode — rentang & judul tren', () => {
  it.each([
    ['', null, null, 'Tren 30 hari'],
    ['hari-ini', '2026-12-13', '2026-12-13', 'Tren hari ini'],
    ['7-hari', '2026-12-07', '2026-12-13', 'Tren 7 hari'],
    ['bulan-ini', '2026-12-01', '2026-12-31', 'Tren Desember 2026'],
    ['bulan-lalu', '2026-11-01', '2026-11-30', 'Tren November 2026'],
    ['2026-10', '2026-10-01', '2026-10-31', 'Tren Oktober 2026'],
  ])('%s', (p, dari, sampai, judul) => {
    expect(r(p)).toMatchObject({ dari, sampai, judulTren: judul });
  });

  it('rentang: "Tren 1 Des – 10 Des 2026"', () => {
    expect(r('rentang', '2026-12-01', '2026-12-10')).toMatchObject({ jenis: 'rentang', dari: '2026-12-01', sampai: '2026-12-10', judulTren: 'Tren 1 Des – 10 Des 2026' });
  });
  it('rentang lintas tahun menulis kedua tahun', () => {
    expect(r('rentang', '2025-12-28', '2026-01-03').judulTren).toBe('Tren 28 Des 2025 – 3 Jan 2026');
  });
  it('rentang tanpa tanggal sah = Semua', () => {
    expect(r('rentang', 'x', '')).toMatchObject({ jenis: 'semua', dari: null, sampai: null });
  });
});

describe('hariTren — setiap hari dalam rentang, nol ikut', () => {
  it('Semua: 30 hari terakhir (perilaku lama, juga untuk Bheesa)', () => {
    const h = hariTren(undefined, NOW, []);
    expect(h).toHaveLength(30);
    expect(h[0]).toBe('2026-11-14');
    expect(h.at(-1)).toBe(NOW);
    expect(hariTren(r(''), NOW, [])).toEqual(h);
  });
  it('Hari ini: satu hari; 7 hari: tujuh hari', () => {
    expect(hariTren(r('hari-ini'), NOW, [])).toEqual([NOW]);
    expect(hariTren(r('7-hari'), NOW, [])).toHaveLength(7);
  });
  it('Bulan ini berhenti di hari ini (hari yang belum terjadi tidak digambar 0)', () => {
    const h = hariTren(r('bulan-ini'), NOW, []);
    expect(h[0]).toBe('2026-12-01');
    expect(h.at(-1)).toBe(NOW);
    expect(h).toHaveLength(13);
  });
  it('Bulan lalu: 30 hari penuh', () => {
    expect(hariTren(r('bulan-lalu'), NOW, [])).toHaveLength(30);
  });
  it('rentang tanpa awal mulai dari data terawal', () => {
    expect(hariTren(r('rentang', undefined, '2026-12-05'), NOW, ['2026-12-03', '2026-12-04'])).toEqual(['2026-12-03', '2026-12-04', '2026-12-05']);
  });
});

describe('galatRentang — revisi tahap 2 (10)', () => {
  it('Dari > Sampai ditolak; Dari = Sampai sah; satu sisi kosong sah', () => {
    expect(galatRentang('2026-12-10', '2026-12-05')).toBe('Tanggal awal harus sebelum tanggal akhir');
    expect(galatRentang('2026-12-05', '2026-12-05')).toBeNull();
    expect(galatRentang('2026-12-01', '2026-12-05')).toBeNull();
    expect(galatRentang('2026-12-10', '')).toBeNull();
    expect(galatRentang(null, '2026-12-10')).toBeNull();
  });
  it('server tidak menerapkan rentang terbalik, juga lewat URL langsung', () => {
    expect(r('rentang', '2026-12-10', '2026-12-05')).toMatchObject({ jenis: 'semua', dari: null, sampai: null });
    expect(r('rentang', '2026-12-05', '2026-12-05')).toMatchObject({ jenis: 'rentang', dari: '2026-12-05', sampai: '2026-12-05' });
  });
});
