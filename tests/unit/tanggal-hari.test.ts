import { describe, expect, it } from 'vitest';
import { calendarDaysBetween, submittedLabel, tanggalWib } from '@/lib/date/days';
import { selisihHari } from '@/lib/format';

/** Revisi tahap 2 (aturan 6, revisi 1a): hari kalender WIB, bukan selisih 24 jam. */
const SEKARANG = '2026-12-13T10:00:00+07:00';

describe('calendarDaysBetween — hari kalender WIB', () => {
  it('menghitung tanggal, bukan kelipatan 24 jam', () => {
    // 20 menit, tetapi sudah lewat tengah malam WIB → 1 hari.
    expect(calendarDaysBetween('2026-12-12T23:50:00+07:00', '2026-12-13T00:10:00+07:00')).toBe(1);
    // Hampir 24 jam, tetapi masih tanggal yang sama → 0 hari.
    expect(calendarDaysBetween('2026-12-13T00:01:00+07:00', '2026-12-13T23:59:00+07:00')).toBe(0);
  });

  it('memakai zona WIB, bukan UTC', () => {
    // 17.30 UTC tanggal 12 = 00.30 WIB tanggal 13.
    expect(tanggalWib('2026-12-12T17:30:00Z')).toBe('2026-12-13');
    expect(calendarDaysBetween('2026-12-12T17:30:00Z', SEKARANG)).toBe(0);
    expect(calendarDaysBetween('2026-12-12T16:59:00Z', SEKARANG)).toBe(1);
  });

  it('menerima tanggal YYYY-MM-DD dan melintasi bulan/tahun', () => {
    expect(calendarDaysBetween('2026-11-30', '2026-12-01')).toBe(1);
    expect(calendarDaysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(calendarDaysBetween('2026-12-13', '2026-12-03')).toBe(-10);
  });

  it('selisihHari lama memakai fungsi yang sama', () => {
    expect(selisihHari('2026-12-03T09:00:00+07:00', SEKARANG)).toBe(calendarDaysBetween('2026-12-03T09:00:00+07:00', SEKARANG));
  });
});

describe('submittedLabel', () => {
  it('dibuat 3 Des, dibaca 13 Des → "Disubmit 10 hari yang lalu"', () => {
    expect(submittedLabel('2026-12-03T08:15:00+07:00', SEKARANG)).toBe('Disubmit 10 hari yang lalu');
  });

  it('hari ini dan kemarin', () => {
    expect(submittedLabel('2026-12-13T00:05:00+07:00', SEKARANG)).toBe('Disubmit hari ini');
    expect(submittedLabel('2026-12-12T23:55:00+07:00', SEKARANG)).toBe('Disubmit kemarin');
    expect(submittedLabel('2026-12-11T12:00:00+07:00', SEKARANG)).toBe('Disubmit 2 hari yang lalu');
  });

  it('waktu di masa depan (jam perangkat terlambat) tetap "hari ini"', () => {
    expect(submittedLabel('2026-12-14T08:00:00+07:00', SEKARANG)).toBe('Disubmit hari ini');
  });

  it('huruf D kapital, tanpa kata "umur"', () => {
    for (const d of ['2026-12-13T08:00:00+07:00', '2026-12-12T08:00:00+07:00', '2026-11-01T08:00:00+07:00']) {
      const l = submittedLabel(d, SEKARANG);
      expect(l.startsWith('Disubmit')).toBe(true);
      expect(l).not.toMatch(/umur/i);
    }
  });
});
